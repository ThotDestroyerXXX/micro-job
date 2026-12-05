import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import {
  createTestPool,
  removeTestData,
  removeUsers,
  resetRateLimits,
  testEmail,
} from "../support/db";
import { makeUser, newPage, PASSWORD, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const keeper = makeUser("keep", stamp);
const leaver = makeUser("leave", stamp);
const job = { id: `e2e-bye-${stamp}`, title: `E2E farewell ${stamp}` };
const pageErrors: string[] = [];

let pool: Pool;
let keeperPage: Page;
let leaverPage: Page;
let leaverId = "";

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  keeperPage = await newPage(browser, pageErrors);
  leaverPage = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  await keeperPage?.context().close();
  await leaverPage?.context().close();
  // A deleted account no longer has a test address
  await removeUsers(pool, [leaverId]);
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

const dialog = (page: Page) => page.getByRole("dialog");
const idOf = async (email: string) =>
  (await pool.query('select id from "user" where email = $1', [email])).rows[0]
    .id as string;

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
  expect(overflow, `${page.url()} scrolls sideways`).toBeLessThanOrEqual(0);
}

test("offers ways out of the verification page", async () => {
  await register(keeperPage, pool, keeper);
  await register(leaverPage, pool, leaver);
  leaverId = await idOf(leaver.email);
  await pool.query('update "user" set email_verified = false where id = $1', [
    leaverId,
  ]);

  const page = leaverPage;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/otp-verification");
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("heading", { name: "Verify your email" })
  ).toBeVisible();
  await expect(page.getByText(leaver.email)).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign Out" })).toBeVisible();
  await page.getByRole("button", { name: "Resend" }).click();
  await expect(page.getByText("Resend available in 30 seconds")).toBeVisible();
  // It counts down
  await expect(page.getByText("Resend available in 28 seconds")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "Do this later" }).click();
  await page.waitForURL((url) => url.pathname === "/");
});

test("moves the account to a new address", async () => {
  const page = leaverPage;
  const next = testEmail("e2e", `moved-${stamp}`);
  await page.goto("/profile/settings");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Change Email" }).click();
  await dialog(page).getByLabel("New email address").fill(next);
  await dialog(page).getByLabel("Your password").fill("Not-the-password-1");
  await dialog(page).getByRole("button", { name: "Send Code" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("not correct");
  await expectNoSidewaysScroll(page);
  await dialog(page).getByLabel("Your password").fill(PASSWORD);
  await dialog(page).getByRole("button", { name: "Send Code" }).click();

  await expect(dialog(page).getByLabel("Code")).toBeVisible();
  const stored = await pool.query(
    "select value from verification where identifier = $1",
    [`change-email-otp-${leaverId}:${next}`]
  );
  await dialog(page)
    .getByLabel("Code")
    .fill(stored.rows[0].value.split(":")[0]);
  await dialog(page).getByRole("button", { name: "Change Email" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText(next)).toBeVisible();
  // The new address is proven
  await expect(page.getByText("Unverified")).toHaveCount(0);
  leaver.email = next;
});

test("hands over a copy of one's data", async () => {
  const page = leaverPage;
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download My Data" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^microjob-data-.*\.json$/);
  const data = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(data.profile.email).toBe(leaver.email);

  const guest = await page.context().browser()!.newContext();
  const refused = await guest.request.get(
    "http://localhost:3000/api/account/export"
  );
  expect(refused.status()).toBe(401);
  await guest.close();
});

test("deletes the account once its work has ended", async () => {
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $2, id, $3, 'remote', 25, 'Fixed Price', '[]', current_date - 2, current_date + 2, 1, true, true, current_date + 30, now()
       from "user" where email = $1`,
    [keeper.email, job.id, job.title]
  );
  const applicationId = `${job.id}-app`;
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, created_at)
     values ($1, $2, $3, 'accepted', now(), now(), now())`,
    [applicationId, job.id, leaverId]
  );
  await pool.query(
    "insert into message (id, application_id, sender_id, body, created_at) values ($1, $2, $3, 'See you there', now())",
    [`${job.id}-msg`, applicationId, leaverId]
  );

  const page = leaverPage;
  await page.goto("/profile/settings");
  await expect(
    page.getByText("Finish or cancel this work first")
  ).toBeVisible();
  await expect(page.getByRole("link", { name: job.title })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expect(
    page.getByRole("button", { name: "Delete Account" })
  ).toHaveCount(0);

  await pool.query(
    "update job_application set status = 'completed', completed_at = now() where id = $1",
    [applicationId]
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Delete Account" }).click();
  await dialog(page).getByLabel("Your password").fill(PASSWORD);
  await expectNoSidewaysScroll(page);
  await dialog(page).getByRole("button", { name: "Delete My Account" }).click();
  await page.waitForURL((url) => url.pathname === "/");

  // Signed out, and the old sign-in leads nowhere
  await page.goto("/profile");
  await page.waitForURL("**/login");
  await resetRateLimits(pool);
  await page.getByLabel("Username").fill(leaver.username);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).last().click();
  await expect(page.getByText(/Login failed/)).toBeVisible();

  await keeperPage.goto(`/users/${leaverId}`);
  await expect(
    keeperPage.getByRole("heading", { name: "This account was deleted" })
  ).toBeVisible();
  await keeperPage.goto(`/messages/${applicationId}`);
  await expect(keeperPage.getByRole("log")).toContainText("See you there");
  await expect(keeperPage.getByRole("note")).toContainText("was deleted");
  await expect(
    keeperPage.getByRole("heading", { name: "Deleted member" })
  ).toBeVisible();
});

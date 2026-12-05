import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { unsubscribeQuery } from "../../src/modules/notification/server/unsubscribe";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, PHOTO, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const host = makeUser("owner", stamp);
const guest = makeUser("visit", stamp);
const job = { id: `e2e-pic-${stamp}`, title: `E2E pictures ${stamp}` };
const other = { id: `e2e-pic2-${stamp}`, title: `E2E second ${stamp}` };
const thread = `${job.id}-app`;
const pageErrors: string[] = [];

let pool: Pool;
let hostPage: Page;
let guestPage: Page;
let guestId = "";
let hostId = "";

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  hostPage = await newPage(browser, pageErrors);
  guestPage = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  await hostPage?.context().close();
  await guestPage?.context().close();
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

const dialog = (page: Page) => page.getByRole("dialog");
const log = (page: Page) => page.getByRole("log");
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

test("sets up two members and an application", async () => {
  await register(hostPage, pool, host);
  await register(guestPage, pool, guest);
  [hostId, guestId] = [await idOf(host.email), await idOf(guest.email)];
  await pool.query(`update "user" set name = 'Omar Owner' where id = $1`, [
    hostId,
  ]);
  await pool.query(`update "user" set name = 'Vina Visitor' where id = $1`, [
    guestId,
  ]);
  for (const item of [job, other]) {
    await pool.query(
      `insert into job (id, user_id, title, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
       values ($1, $2, $3, 'remote', 25, 'Fixed Price', '[]', current_date + 2, current_date + 3, 1, true, true, current_date + 30, now())`,
      [item.id, hostId, item.title]
    );
  }
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, created_at)
     values ($1, $2, $3, 'applied', now(), now())`,
    [thread, job.id, guestId]
  );
});

test("sends a photo that only the two sides can open", async ({ browser }) => {
  const page = guestPage;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/messages/${thread}`);
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Attach a photo").setInputFiles(PHOTO);
  await expect(page.getByText(PHOTO.name)).toBeVisible();
  await page.getByLabel("Your message").fill("Here is the fence");
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Send", exact: true }).click();

  const photo = log(page).getByRole("img", { name: "Photo you sent" });
  await expect(photo).toBeVisible();
  // The picture itself arrives through our own route
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.getByText(PHOTO.name)).toBeHidden();
  await expectNoSidewaysScroll(page);
  const address = (await photo.getAttribute("src"))!;

  await hostPage.goto(`/messages/${thread}`);
  await expect(
    log(hostPage).getByRole("img", { name: "Photo from Vina Visitor" })
  ).toBeVisible();
  const stranger = await browser.newContext();
  const refused = await stranger.request.get(`http://localhost:3000${address}`);
  expect(refused.status()).toBe(401);
  await stranger.close();
});

test("edits and deletes one's own message", async () => {
  const page = guestPage;
  await page.getByRole("button", { name: "Edit message" }).click();
  await dialog(page).getByLabel("New text").fill("Here is the gate");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(log(page).getByText("Here is the gate")).toBeVisible();
  await expect(log(page).getByText(/edited/)).toBeVisible();
  await expectNoSidewaysScroll(page);

  await hostPage.reload();
  await expect(log(hostPage).getByText("Here is the gate")).toBeVisible();
  // Nothing of theirs can be changed
  await expect(
    hostPage.getByRole("button", { name: "Edit message" })
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Delete message" }).click();
  await dialog(page).getByRole("button", { name: "Delete Message" }).click();
  await expect(log(page).getByText("Message deleted")).toBeVisible();
  await hostPage.reload();
  await expect(log(hostPage).getByText("Message deleted")).toBeVisible();
  await expect(log(hostPage).getByRole("img")).toHaveCount(0);
});

test("blocks a member and lets them back", async () => {
  const page = hostPage;
  await page.goto(`/users/${guestId}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Block", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Block Member" }).click();
  await expect(page.getByRole("note")).toContainText("You blocked");
  const status = await pool.query(
    "select status from job_application where id = $1",
    [thread]
  );
  expect(status.rows[0].status).toBe("rejected");

  await guestPage.goto(`/job/${other.id}`);
  await expect(
    guestPage.getByRole("button", { name: "Not Available" })
  ).toBeDisabled();
  await guestPage.goto(`/messages/${thread}`);
  await expect(guestPage.getByRole("note")).toContainText("closed");
  await expect(guestPage.getByText("You blocked")).toHaveCount(0);

  await page.goto("/profile/settings");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("link", { name: "Vina Visitor" })).toBeVisible();
  await page.getByRole("button", { name: "Unblock" }).click();
  await expect(page.getByText("You have not blocked anyone.")).toBeVisible();
  await guestPage.goto(`/job/${other.id}`);
  await expect(
    guestPage.getByRole("button", { name: "Apply Now" })
  ).toBeVisible();
});

test("changes email settings on the profile and from a link", async ({
  browser,
}) => {
  const page = guestPage;
  const saved = async (column: string) =>
    (
      await pool.query(
        `select ${column} as on from notification_preference where user_id = $1`,
        [guestId]
      )
    ).rows[0]?.on;
  await page.goto("/profile/settings");
  await page.waitForLoadState("networkidle");
  const reviews = page.getByRole("switch", { name: /Reviews/ });
  await expect(reviews).toBeChecked();
  // Only moderators have this one
  await expect(page.getByText("Moderation alerts")).toHaveCount(0);
  await reviews.click();
  await expect(reviews).not.toBeChecked();
  await expect.poll(() => saved("reviews")).toBe(false);
  await expectNoSidewaysScroll(page);

  const visitor = await newPage(browser, pageErrors);
  await visitor.setViewportSize({ width: 390, height: 844 });
  const query = unsubscribeQuery(guestId, "reminders")!;
  expect((await visitor.goto(`/unsubscribe?${query}x`))!.status()).toBe(404);
  await visitor.goto(`/unsubscribe?${query}`);
  await visitor.waitForLoadState("networkidle");
  // Opening the link changes nothing by itself
  expect(await saved("reminders")).toBe(true);
  await expectNoSidewaysScroll(visitor);
  await visitor.getByRole("button", { name: "Stop These Emails" }).click();
  await expect(visitor.getByRole("status")).toContainText("Done");
  expect(await saved("reminders")).toBe(false);
  await visitor.context().close();
});

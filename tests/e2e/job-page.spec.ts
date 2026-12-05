import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const owner = `e2e-page-${stamp}`;
const seeker = makeUser("pager", stamp);
const main = { id: `${owner}-main`, title: `Paged ${stamp} main` };
const other = { id: `${owner}-other`, title: `Paged ${stamp} other` };
const pageErrors: string[] = [];

let pool: Pool;
let page: Page;

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Petra Poster', $2, true, now(), now())`,
    [owner, `${owner}@example.com`]
  );
  for (const job of [main, other]) {
    await pool.query(
      `insert into job (id, user_id, title, description, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
       values ($1, $2, $3, 'Work used by a browser test.', 'remote', 45, 'Fixed Price', '[]', current_date + 3, current_date + 3, 1, true, true, current_date + 30, now())`,
      [job.id, owner, job.title]
    );
  }
  page = await newPage(browser, pageErrors);
  await page.setViewportSize({ width: 360, height: 740 });
});

test.afterAll(async () => {
  await page?.context().close();
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

const bar = () => page.locator("[data-action-bar]");
const overflow = () =>
  page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );

/** The bar sits wholly above the phone's navigation. */
async function expectBarAboveNavigation() {
  const action = (await bar().boundingBox())!;
  const nav = (await page
    .getByRole("navigation", { name: "Main" })
    .boundingBox())!;
  expect(action.y + action.height).toBeLessThanOrEqual(nav.y + 1);
}

test("keeps pay and the way to apply on screen on a phone", async () => {
  await page.goto(`/job/${main.id}`);
  await expect(page.getByRole("heading", { name: main.title })).toBeVisible();
  await expect(
    bar().getByRole("link", { name: "Log in to apply" })
  ).toBeInViewport();
  await expect(bar()).toContainText("$45.00");
  await expectBarAboveNavigation();
  expect(await overflow()).toBeLessThanOrEqual(0);

  // Scrolled to the end, nothing at the foot of the page is under the bar
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const link = (await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Privacy Policy" })
    .boundingBox())!;
  expect(link.y + link.height).toBeLessThanOrEqual(
    (await bar().boundingBox())!.y
  );
});

test("leads to the employer's other open job", async () => {
  await page
    .getByRole("region", { name: "Other open jobs from Petra Poster" })
    .getByRole("link", { name: new RegExp(other.title) })
    .click();
  await page.waitForURL(`**/job/${other.id}`);
});

test("applies from the bar", async () => {
  await register(page, pool, seeker);
  await page.goto(`/job/${main.id}`);
  await page.waitForLoadState("networkidle");
  await bar().getByRole("button", { name: "Apply now" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Your message")
    .fill("I have done this kind of work many times before.");
  await dialog.getByRole("button", { name: "Send application" }).click();
  await expect(
    page.getByText("Job application submitted successfully")
  ).toBeVisible();

  await page.goto(`/job/${main.id}`);
  await expect(
    bar().getByRole("button", { name: "Application pending" })
  ).toBeDisabled();
  await expect(bar().getByRole("link", { name: "Message" })).toBeVisible();
  await expectBarAboveNavigation();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

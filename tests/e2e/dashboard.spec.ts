import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const employer = makeUser("dashboss", stamp);
const worker = makeUser("dashhand", stamp);
const job = (key: string, title: string) => ({
  id: `e2e-dash-${key}-${stamp}`,
  title: `${title} ${stamp}`,
});
const fence = job("fence", "Paint the fence");
const garage = job("garage", "Clear the garage");
const shed = job("shed", "Mend the shed");
const pageErrors: string[] = [];

let pool: Pool;
let employerPage: Page;
let workerPage: Page;

/** Work that ended, accepted, and perhaps already called done by the employer. */
async function addWork(work: typeof fence, saidDone: boolean) {
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, preferred_payment_method, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $2, id, $3, 'remote', 40, 'Fixed Price', 'Cash', '[]', current_date - 6, current_date - 5, 1, true, true, current_date - 7, now()
       from "user" where email = $1`,
    [employer.email, work.id, work.title]
  );
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, completion_requested_by, completion_requested_at, completion_amount, created_at)
     select $1 || '-app', $1, id, 'accepted', now(), now(),
            case when $3 then 'employer' end, case when $3 then now() at time zone 'utc' end, case when $3 then 40 end, now()
       from "user" where email = $2`,
    [work.id, worker.email, saidDone]
  );
}

const applicationOf = async (work: typeof fence) =>
  (
    await pool.query(
      "select status, completion_requested_by, dispute_reason, payment_received_at, worker_rating from job_application where job_id = $1",
      [work.id]
    )
  ).rows[0];

const region = (page: Page, name: string) => page.getByRole("region", { name });
const entry = (page: Page, name: string | RegExp) =>
  region(page, "Needs your action").getByRole("listitem", { name });
const dialog = (page: Page) => page.getByRole("dialog");

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  employerPage = await newPage(browser, pageErrors);
  workerPage = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  await employerPage?.context().close();
  await workerPage?.context().close();
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

test("shows a newcomer how to start", async () => {
  await register(employerPage, pool, employer);
  await register(workerPage, pool, worker);
  await pool.query('update "user" set name = $2 where email = $1', [
    employer.email,
    "Elena Hirer",
  ]);

  const page = workerPage;
  await page.goto("/dashboard");
  await expect(region(page, "Getting started")).toBeVisible();
  await expect(
    region(page, "Getting started").getByRole("link", { name: "Browse Jobs" })
  ).toBeVisible();
  for (const name of ["Needs your action", "Upcoming work", "Earnings"]) {
    await expect(region(page, name)).toHaveCount(0);
  }
});

test("confirms work, records the pay and reviews, all in place", async () => {
  await addWork(fence, true);
  await addWork(garage, false);
  await addWork(shed, true);

  const page = workerPage;
  await page.goto("/dashboard");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("3 things need you")).toBeVisible();

  await entry(page, `Confirm “${fence.title}” as done`)
    .getByRole("button", { name: "Confirm Done" })
    .click();
  await expect(page.getByText("Work confirmed as complete")).toBeVisible();
  const paid = entry(page, `Were you paid for “${fence.title}”?`);
  await expect(paid).toBeVisible();
  expect((await applicationOf(fence)).status).toBe("completed");

  const earnings = region(page, "Earnings");
  await expect(earnings.getByRole("definition")).toHaveText([
    "$40.00",
    "$40.00",
  ]);
  await paid.getByRole("button", { name: "Mark Payment Received" }).click();
  await expect(paid).toHaveCount(0);
  await expect(earnings.getByRole("definition")).toHaveText([
    "$40.00",
    "$0.00",
  ]);
  expect((await applicationOf(fence)).payment_received_at).not.toBeNull();
  // The record beside it follows as well
  await expect(region(page, "You").getByText("1 job completed")).toBeVisible();

  await entry(page, "Review Elena Hirer")
    .getByRole("button", { name: "Leave a Review" })
    .click();
  const radio = page.getByRole("radio", { name: "5 stars" });
  await dialog(page).locator("label").filter({ has: radio }).click();
  await dialog(page).getByLabel("Your review").fill("Clear and quick to pay.");
  await dialog(page).getByRole("button", { name: "Submit Review" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(entry(page, "Review Elena Hirer")).toHaveCount(0);
  expect((await applicationOf(fence)).worker_rating).toBe(5);
});

test("disputes one piece of work and marks another done", async () => {
  const page = workerPage;
  await entry(page, `Confirm “${shed.title}” as done`)
    .getByRole("button", { name: "Not Done" })
    .click();
  await dialog(page).getByLabel("Reason").fill("The roof still leaks badly");
  await dialog(page).getByRole("button", { name: "Send" }).click();
  await expect(dialog(page)).toBeHidden();
  // Turned down, it waits to be marked done again
  await expect(entry(page, `Mark “${shed.title}” as done`)).toBeVisible();
  expect((await applicationOf(shed)).dispute_reason).toContain("roof");

  await entry(page, `Mark “${garage.title}” as done`)
    .getByRole("button", { name: "Mark as Done" })
    .click();
  await dialog(page)
    .getByRole("button", { name: "Send for Confirmation" })
    .click();
  await expect(dialog(page)).toBeHidden();
  await expect(entry(page, `Mark “${garage.title}” as done`)).toHaveCount(0);
  await expect(
    region(page, "Upcoming work").getByRole("link", {
      name: new RegExp(garage.title),
    })
  ).toContainText("Awaiting confirmation");
  expect((await applicationOf(garage)).completion_requested_by).toBe("worker");
});

test("shows the employer their side, on a phone too", async () => {
  const page = employerPage;
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/dashboard");
  await expect(
    entry(page, `Confirm “${garage.title}” as done`)
  ).toBeVisible();
  await expect(region(page, "My posted jobs")).toContainText(shed.title);
  await page.waitForLoadState("networkidle");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
  ).toBeLessThanOrEqual(0);
  await expect(
    page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Dashboard" })
  ).toHaveAttribute("aria-current", "page");
});

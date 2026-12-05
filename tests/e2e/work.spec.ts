import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const employer = makeUser("hirer", stamp);
const worker = makeUser("doer", stamp);
const hourly = { id: `e2e-hourly-${stamp}`, title: `E2E hourly ${stamp}` };
const fixed = { id: `e2e-fixed-${stamp}`, title: `E2E fixed ${stamp}` };
const pageErrors: string[] = [];

let pool: Pool;
let employerPage: Page;
let workerPage: Page;

async function addJob(job: typeof hourly, payType: string, pay: number) {
  await pool.query(
    `insert into job (id, user_id, title, short_description, description, location_type, pay_amount, pay_type, preferred_payment_method, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $2, id, $3, 'Work used by a test', 'Work used by a browser test.', 'remote', $4, $5, 'Cash', '[]', current_date - 1, current_date + 2, 1, true, true, current_date + 30, now()
       from "user" where email = $1`,
    [employer.email, job.id, job.title, pay, payType]
  );
}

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

const applicationOf = async (jobId: string) =>
  (
    await pool.query(
      "select status, completion_amount::float8, payment_received_at, employer_rating, worker_rating from job_application where job_id = $1",
      [jobId]
    )
  ).rows[0];

const dialog = (page: Page) => page.getByRole("dialog");
const card = (page: Page, title: string) =>
  page.getByRole("article", { name: title });

/** Opens the rest of one application. */
const open = (page: Page, title: string) =>
  card(page, title).getByRole("button", { name: "Details" }).click();

async function apply(page: Page, jobId: string, button = "Apply Now") {
  await page.goto(`/job/${jobId}`);
  await page.getByRole("button", { name: button }).click();
  await page
    .getByPlaceholder(/Tell the employer why/)
    .fill("I have done this kind of work many times before.");
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(
    page.getByText("Job application submitted successfully")
  ).toBeVisible();
}

async function accept(page: Page, jobId: string) {
  await page.goto(`/job/manage-applications/${jobId}`);
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(
    page.getByText(/Application status updated successfully/)
  ).toBeVisible();
}

async function review(page: Page, stars: number, text: string) {
  await page.getByRole("button", { name: "Leave a Review" }).click();
  const radio = page.getByRole("radio", { name: `${stars} stars` });
  // Clicking the star itself, as a person would
  await dialog(page).locator("label").filter({ has: radio }).click();
  await expect(radio).toBeChecked();
  await dialog(page).getByLabel("Your review").fill(text);
  await dialog(page).getByRole("button", { name: "Submit Review" }).click();
  await expect(dialog(page)).toBeHidden();
}

test("lets a worker withdraw and apply again", async () => {
  await register(employerPage, pool, employer);
  await register(workerPage, pool, worker);
  for (const [email, name] of [
    [employer.email, "Elena Hirer"],
    [worker.email, "Wira Doer"],
  ]) {
    await pool.query('update "user" set name = $2 where email = $1', [
      email,
      name,
    ]);
  }
  await addJob(hourly, "Hourly", 12);
  await addJob(fixed, "Fixed Price", 80);

  const page = workerPage;
  await apply(page, hourly.id);
  await page.goto(`/job/${hourly.id}`);
  await expect(
    page.getByRole("button", { name: "Application Pending" })
  ).toBeDisabled();
  await page.getByRole("link", { name: "Manage in My Applications" }).click();
  await page.waitForURL("**/applications");

  await open(page, hourly.title);
  await card(page, hourly.title)
    .getByRole("button", { name: "Withdraw" })
    .click();
  await dialog(page)
    .getByRole("button", { name: "Withdraw Application" })
    .click();
  await expect(page.getByText("Application withdrawn")).toBeVisible();
  expect((await applicationOf(hourly.id)).status).toBe("withdrawn");

  await apply(page, hourly.id, "Apply Again");
  expect((await applicationOf(hourly.id)).status).toBe("applied");
});

test("marks hourly work done, is turned down, and is confirmed", async () => {
  await accept(employerPage, hourly.id);

  const page = workerPage;
  const markDone = async (hours: string, total: string) => {
    await page.goto("/applications");
    await card(page, hourly.title)
      .getByRole("button", { name: "Mark as Done" })
      .click();
    await dialog(page).getByLabel("Hours worked").fill(hours);
    await expect(dialog(page).getByText(total)).toBeVisible();
    await dialog(page)
      .getByRole("button", { name: "Send for Confirmation" })
      .click();
    await expect(dialog(page)).toBeHidden();
  };
  await markDone("3", "$36.00");
  await expect(card(page, hourly.title)).toContainText("Waiting for");

  const boss = employerPage;
  await boss.goto(`/job/manage-applications/${hourly.id}`);
  await boss.getByRole("button", { name: "Not Done" }).click();
  await dialog(boss).getByRole("button", { name: "Send" }).click();
  await expect(dialog(boss).getByRole("alert")).toContainText("at least 10");
  await dialog(boss)
    .getByLabel("Reason")
    .fill("The back garden is still untouched");
  await dialog(boss).getByRole("button", { name: "Send" }).click();
  await expect(dialog(boss)).toBeHidden();

  await page.goto("/applications");
  await expect(card(page, hourly.title)).toContainText(
    "The back garden is still untouched"
  );
  await markDone("2.5", "$30.00");

  await boss.reload();
  await boss.getByRole("button", { name: "Confirm Done" }).click();
  await expect(boss.getByText("Work confirmed as complete")).toBeVisible();
  expect(await applicationOf(hourly.id)).toMatchObject({
    status: "completed",
    completion_amount: 30,
  });
});

test("keeps reviews hidden until both are written", async () => {
  const boss = employerPage;
  await boss.goto(`/job/manage-applications/${hourly.id}`);
  await review(boss, 4, "Tidy work and good company.");

  const page = workerPage;
  await page.goto("/applications");
  const mine = card(page, hourly.title);
  await expect(mine).toContainText("Elena Hirer has reviewed you");
  expect(await page.content()).not.toContain("Tidy work and good company.");

  await review(page, 5, "Clear instructions and paid at once.");
  await open(page, hourly.title);
  await expect(mine).toContainText("Tidy work and good company.");
  expect(await applicationOf(hourly.id)).toMatchObject({
    employer_rating: 4,
    worker_rating: 5,
  });
});

test("records earnings and shows real figures", async () => {
  const page = workerPage;
  await page.goto("/dashboard");
  await expect(page.getByText("1 job completed")).toBeVisible();
  await page.getByRole("link", { name: "Earnings", exact: true }).click();
  await page.waitForURL("**/earnings");
  await expect(page.getByRole("definition").first()).toHaveText("$30.00");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const file = await (await download).path();
  const csv = readFileSync(file, "utf8");
  expect(csv).toContain(
    "Completed,Job,Employer,Payment method,Hours,Amount,Received"
  );
  expect(csv).toContain(`${hourly.title},Elena Hirer,Cash,2.5,30.00,No`);

  await page.getByRole("button", { name: "Mark received" }).click();
  await expect(
    page.getByRole("button", { name: "Received", exact: true })
  ).toBeVisible();
  expect((await applicationOf(hourly.id)).payment_received_at).not.toBeNull();

  await page.goto("/profile");
  await expect(page.getByText("Tidy work and good company.")).toBeVisible();
  await expect(
    page.getByText("1 completed · 0 cancelled by you")
  ).toBeVisible();

  // The employer's rating follows their jobs
  await page.goto(`/job/${fixed.id}`);
  await expect(page.getByText("(1 review)")).toBeVisible();
  await expect(page.getByText("5.0")).toBeVisible();
});

test("cancels accepted work with a reason", async () => {
  await apply(workerPage, fixed.id);
  await accept(employerPage, fixed.id);

  const boss = employerPage;
  await boss.getByRole("button", { name: "Cancel Work" }).click();
  await dialog(boss).getByLabel("Reason").fill("The plans changed this week");
  await dialog(boss).getByRole("button", { name: "Cancel Work" }).click();
  await expect(boss.getByText("Work cancelled", { exact: true })).toBeVisible();

  await workerPage.goto("/applications");
  await expect(card(workerPage, fixed.title)).toContainText(
    "Elena Hirer cancelled: The plans changed this week"
  );
  await workerPage.goto(`/job/${fixed.id}`);
  await expect(
    workerPage.getByRole("button", { name: "Work Cancelled" })
  ).toBeDisabled();
});

test("protects the daily job", async ({ request }) => {
  expect((await request.get("/api/cron/daily")).status()).toBe(401);
  const response = await request.get("/api/cron/daily", {
    headers: { authorization: "Bearer e2e-cron-secret" },
  });
  expect(response.status()).toBe(200);
  expect(await response.json()).toHaveProperty("completed");
});

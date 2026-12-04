import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData } from "../support/db";
import { login, makeUser, newPage, pickNextMonth15, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const employer = makeUser("emp", stamp);
const worker = makeUser("wrk", stamp);
const jobTitle = `E2E job ${stamp}`;
const pageErrors: string[] = [];

let pool: Pool;
let employerPage: Page;
let workerPage: Page;
let jobId: string;
let applicationId: string;

async function applicationStatus() {
  const result = await pool.query(
    "select status from job_application where id = $1",
    [applicationId]
  );
  return result.rows[0].status as string;
}

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  employerPage = await newPage(browser, pageErrors);
  workerPage = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  await employerPage?.context().close();
  await workerPage?.context().close();
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

test("registers two users and verifies them by email code", async () => {
  await register(employerPage, pool, employer);
  await register(workerPage, pool, worker);

  const result = await pool.query(
    'select email_verified from "user" where email = any($1)',
    [[employer.email, worker.email]]
  );
  expect(result.rows.map((row) => row.email_verified)).toEqual([true, true]);
});

test("logs in with a username", async ({ browser }) => {
  const page = await newPage(browser, pageErrors);
  await login(page, employer);
  await page.goto("/dashboard");
  await expect(page.getByText("Quick Actions")).toBeVisible();
  await page.context().close();
});

test("posts a job", async () => {
  const page = employerPage;
  await page.goto("/job/create");
  await page.getByLabel("Job Title *").fill(jobTitle);
  await page.getByLabel("Short Description *").fill("A short test description");
  await page
    .getByLabel("Detailed Description *")
    .fill("A longer test description of the work to be done.");
  await page.getByRole("button", { name: "Add Time Slot" }).click();
  await page.getByPlaceholder("0.00").fill("25");
  await pickNextMonth15(page, "Apply Deadline Date");
  await page.getByRole("button", { name: "Post Job" }).click();
  await expect(page.getByText("Job created successfully")).toBeVisible();

  const result = await pool.query("select id from job where title = $1", [
    jobTitle,
  ]);
  jobId = result.rows[0].id;
});

test("shows the job in the list and on its detail page", async () => {
  await workerPage.goto("/job");
  await expect(workerPage.getByText(jobTitle).first()).toBeVisible();
  await workerPage.goto(`/job/${jobId}`);
  await expect(
    workerPage.getByRole("button", { name: "Apply Now" })
  ).toBeVisible();
});

test("lets a worker apply", async () => {
  const page = workerPage;
  await page.getByRole("button", { name: "Apply Now" }).click();
  await page
    .getByPlaceholder(/Tell the employer why/)
    .fill("I have done this kind of work many times before.");
  await page.getByRole("button", { name: "Submit Application" }).click();
  await expect(
    page.getByText("Job application submitted successfully")
  ).toBeVisible();

  const result = await pool.query(
    "select id from job_application where job_id = $1",
    [jobId]
  );
  applicationId = result.rows[0].id;
});

test("blocks a non-owner from deciding an application", async () => {
  const response = await workerPage.request.post(
    "/api/trpc/job.updateApplicationStatus",
    { data: { json: { applicationId, newStatus: "accepted" } } }
  );
  expect(response.status()).toBe(404);
  expect(await applicationStatus()).toBe("applied");
});

test("blocks users from setting their own rating", async ({ baseURL }) => {
  const response = await workerPage.request.post("/api/auth/update-user", {
    data: { rating: 5 },
    headers: { origin: baseURL! },
  });
  expect(response.status()).toBe(400);
});

test("lets the owner accept the application", async () => {
  await employerPage.goto(`/job/manage-applications/${jobId}`);
  await employerPage
    .getByRole("button", { name: "Accept", exact: true })
    .click();
  await expect(
    employerPage.getByText("Application status updated successfully")
  ).toBeVisible();
  expect(await applicationStatus()).toBe("accepted");
});

test("renders the signed-in pages", async () => {
  for (const [url, text] of [
    ["/profile", "Contact Information"],
    ["/dashboard", "Upcoming Jobs"],
    ["/job/manage-applications", "My Jobs"],
  ]) {
    await employerPage.goto(url);
    await expect(employerPage.getByText(text).first()).toBeVisible();
  }
});

test("signs out through the navbar menu", async () => {
  const page = employerPage;
  await page.goto("/dashboard");
  await page.locator("nav li span").first().click();
  await page
    .getByRole("menuitem", { name: /sign out/i })
    .or(page.getByRole("button", { name: /sign out/i }))
    .first()
    .click();
  await page.waitForURL("**/login");
});

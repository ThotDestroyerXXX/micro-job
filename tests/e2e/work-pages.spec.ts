import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const owner = makeUser("sorter", stamp);
const base = `e2e-sort-${stamp}`;
const jobId = `${base}-job`;
const pageErrors: string[] = [];

let pool: Pool;
let page: Page;

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  page = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  await page?.context().close();
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

const overflow = () =>
  page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
const detail = (name: string) => page.getByRole("article", { name });
const entry = (name: string) =>
  page.getByRole("list", { name: "Applicants" }).getByRole("button", { name });

test("sets up a job with two applicants", async () => {
  await register(page, pool, owner);
  await pool.query(
    `insert into job (id, user_id, title, category, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $2, id, $3, 'Pet Care', 'remote', 25, 'Fixed Price', '[]', current_date + 5, current_date + 6, 2, true, true, current_date + 3, now()
       from "user" where email = $1`,
    [owner.email, jobId, `Sorted ${stamp} job`]
  );
  for (const [key, name, minutes] of [
    ["ana", "Ana Applicant", 1],
    ["bo", "Bo Bidder", 2],
  ] as const) {
    await pool.query(
      `insert into "user" (id, name, email, email_verified, created_at, updated_at)
       values ($1, $2, $3, true, now(), now())`,
      [`${base}-${key}`, name, `${base}-${key}@example.com`]
    );
    await pool.query(
      `insert into job_application (id, job_id, user_id, status, applied_at, application_reason, created_at)
       values ($1, $2, $3, 'applied', now(), $4, now() - make_interval(mins => $5))`,
      [`${base}-app-${key}`, jobId, `${base}-${key}`, `${name} writes`, minutes]
    );
  }
});

test("lists the job with what is waiting, and a close deadline", async () => {
  await page.goto("/job/manage-applications");
  const row = page.locator(`tr[data-job="${jobId}"]`);
  await expect(row).toContainText("2 to answer");
  await expect(row).toContainText("0 of 2");
  await expect(row).toContainText("Closes ");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Search your jobs").fill("nothing like it");
  await expect(page.getByText("No jobs match.")).toBeVisible();

  await page.setViewportSize({ width: 360, height: 740 });
  await page.getByLabel("Search your jobs").fill("");
  await expect(row).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test("shows one applicant beside the list, chosen in the address", async () => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/job/manage-applications/${jobId}`);
  await page.waitForLoadState("networkidle");
  // The first is chosen without asking
  await expect(detail("Ana Applicant")).toContainText("Ana Applicant writes");
  await entry("Bo Bidder").click();
  await expect(detail("Bo Bidder")).toContainText("Bo Bidder writes");
  expect(page.url()).toContain(`applicant=${base}-app-bo`);

  await page.reload();
  await expect(detail("Bo Bidder")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await detail("Bo Bidder")
    .getByRole("button", { name: "Reject", exact: true })
    .click();
  // Still on screen after the decision, though no longer waiting
  await expect(detail("Bo Bidder")).toContainText("Rejected");
  await expect(page.getByRole("tab", { name: "Waiting (1)" })).toHaveAttribute(
    "aria-selected",
    "true"
  );
});

test("moves between list and applicant on a phone", async () => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/job/manage-applications/${jobId}`);
  await page.waitForLoadState("networkidle");
  await expect(detail("Ana Applicant")).toHaveCount(0);
  await entry("Ana Applicant").click();
  await expect(detail("Ana Applicant")).toBeVisible();
  await expect(entry("Ana Applicant")).toBeHidden();
  expect(await overflow()).toBeLessThanOrEqual(0);

  // The browser's own back button returns to the list
  await page.goBack();
  await expect(entry("Ana Applicant")).toBeVisible();
  await entry("Ana Applicant").click();
  await page.getByRole("button", { name: "All applicants" }).click();
  await expect(entry("Ana Applicant")).toBeVisible();
});

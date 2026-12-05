import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import {
  fillJobBasics,
  makeUser,
  newPage,
  nextStep,
  PHOTO,
  register,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const employer = makeUser("boss", stamp);
const worker = makeUser("hand", stamp);
const title = `E2E managed ${stamp}`;
const copyTitle = `E2E copy ${stamp}`;
const pageErrors: string[] = [];

let pool: Pool;
let employerPage: Page;
let workerPage: Page;
let jobId: string;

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

const one = async (query: string, values: unknown[]) =>
  (await pool.query(query, values)).rows[0];
const photosOf = async (id: string) =>
  (
    await pool.query(
      "select public_id from job_image where job_id = $1 order by position",
      [id]
    )
  ).rows.map((row) => row.public_id as string);

const bell = (page: Page) =>
  page.getByRole("button", { name: /^Notifications/ });

/** The row of one of the user's own jobs. */
const ownCard = (page: Page, name: string) =>
  page.locator("tr[data-job]").filter({
    has: page.getByRole("link", { name, exact: true }),
  });

async function chooseAction(page: Page, name: string, action: string) {
  await ownCard(page, name)
    .getByRole("button", { name: "Job actions" })
    .click();
  await page.getByRole("menuitem", { name: action }).click();
}

test("asks for a verified email before posting or applying", async () => {
  await register(employerPage, pool, employer);
  await register(workerPage, pool, worker);
  const verified = (value: boolean) =>
    pool.query('update "user" set email_verified = $2 where email = $1', [
      worker.email,
      value,
    ]);
  await verified(false);
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select 'e2e-gate-' || $2::text, id, 'E2E gate', 'remote', 5, 'Hourly', '[]', current_date + 3, current_date + 3, 1, true, true, current_date + 30, now()
       from "user" where email = $1`,
    [employer.email, stamp]
  );

  await workerPage.goto("/job/create");
  await expect(
    workerPage.getByRole("heading", {
      name: "Verify your email to post a job",
    })
  ).toBeVisible();
  await workerPage.goto(`/job/e2e-gate-${stamp}`);
  await expect(
    workerPage.getByRole("button", { name: "Verify your email to apply" })
  ).toBeVisible();

  await verified(true);
  await pool.query("delete from job where id = $1", [`e2e-gate-${stamp}`]);
});

test("posts a job with photos and chooses the cover", async () => {
  const page = employerPage;
  await page.goto("/job/create");
  await fillJobBasics(page, title);
  await page.getByRole("button", { name: "Add working hours" }).click();
  await nextStep(page, "Pay and visibility");
  await page.getByPlaceholder("0.00").fill("40");
  await nextStep(page, "Photos");

  const input = page.getByLabel("Add photos");
  await input.setInputFiles({ ...PHOTO, name: "a.gif", mimeType: "image/gif" });
  await expect(page.getByText("Photos must be JPG, PNG or WebP")).toBeVisible();
  await input.setInputFiles([PHOTO, { ...PHOTO, name: "second.png" }]);
  await expect(page.getByRole("img", { name: "Photo 2" })).toBeVisible();
  await page.getByRole("button", { name: "Make cover" }).click();

  await page.getByRole("button", { name: "Post job" }).click();
  await page.waitForURL(/\/job\/(?!create)[\w-]+$/);
  jobId = new URL(page.url()).pathname.split("/").pop()!;

  expect(await photosOf(jobId)).toHaveLength(2);
  await expect(
    page.getByRole("img", { name: `${title}, photo 1 of 2` })
  ).toBeVisible();
  await page.getByRole("button", { name: "Show photo 2" }).click();
  await expect(
    page.getByRole("img", { name: `${title}, photo 2 of 2` })
  ).toBeVisible();

  await page.goto("/job");
  await expect(
    page
      .locator(`[data-job="${jobId}"] img[src*="res.cloudinary.com"]`)
      .first()
  ).toBeVisible();
});

test("tells the employer about a new application", async () => {
  await workerPage.goto(`/job/${jobId}`);
  await workerPage.getByRole("button", { name: "Apply Now" }).click();
  await workerPage
    .getByPlaceholder(/Tell the employer why/)
    .fill("I have done this kind of work many times before.");
  await workerPage.getByRole("button", { name: "Send application" }).click();
  await expect(
    workerPage.getByText("Job application submitted successfully")
  ).toBeVisible();

  const page = employerPage;
  await page.goto("/dashboard");
  await expect(bell(page)).toHaveAccessibleName("Notifications, 1 unread");
  await bell(page).click();
  await page
    .getByRole("menuitem", { name: new RegExp(`New application: ${title}`) })
    .click();
  await page.waitForURL(`**/job/manage-applications/${jobId}`);
  await expect(bell(page)).toHaveAccessibleName("Notifications");
});

test("edits the terms and tells the applicant", async () => {
  const page = employerPage;
  await page.goto(`/job/${jobId}`);
  await page.getByRole("link", { name: "Edit Job" }).click();
  await page.waitForURL(`**/job/${jobId}/edit`);

  // The form starts with what was saved
  await expect(page.getByLabel("Job title")).toHaveValue(title);
  await expect(page.getByPlaceholder("0.00")).toHaveValue("40");
  await page.getByPlaceholder("0.00").fill("45");
  await page.getByRole("button", { name: "Remove photo 2" }).click();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Job updated")).toBeVisible();
  await page.waitForURL(`**/job/${jobId}`);

  expect(await photosOf(jobId)).toHaveLength(1);
  expect(
    await one("select pay_amount::float8 from job where id = $1", [jobId])
  ).toEqual({ pay_amount: 45 });

  await workerPage.goto("/");
  await bell(workerPage).click();
  await expect(
    workerPage.getByRole("menuitem", { name: /changed the pay/ })
  ).toBeVisible();
  const readAll = workerPage.getByRole("menuitem", {
    name: "Mark all as read",
  });
  await readAll.click();
  // Gone once nothing is unread
  await expect(readAll).toBeHidden();
  await workerPage.keyboard.press("Escape");
  await expect(bell(workerPage)).toHaveAccessibleName("Notifications");
});

test("accepts from the applicant's details", async () => {
  const page = employerPage;
  await page.goto(`/job/manage-applications/${jobId}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(
    page.getByText(/Application status updated successfully/)
  ).toBeVisible();
  // The one just decided stays in view
  await expect(
    page.getByRole("button", { name: "Cancel work" })
  ).toBeVisible();

  await workerPage.goto("/");
  await bell(workerPage).click();
  await expect(
    workerPage.getByRole("menuitem", {
      name: new RegExp(`You were accepted: ${title}`),
    })
  ).toBeVisible();
});

test("locks the terms after acceptance but not the text", async () => {
  const page = employerPage;
  await page.goto(`/job/${jobId}/edit`);
  await expect(page.getByRole("note")).toContainText("locked");
  await expect(page.getByPlaceholder("0.00")).toBeDisabled();
  await expect(page.getByLabel("Job type")).toBeDisabled();
  await expect(page.getByLabel("Start date")).toBeDisabled();
  await expect(page.getByLabel("Application deadline")).toBeEnabled();

  await page.getByLabel("Short description").fill("A clearer description");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Job updated")).toBeVisible();
  expect(
    await one(
      "select short_description, pay_amount::float8 from job where id = $1",
      [jobId]
    )
  ).toEqual({ short_description: "A clearer description", pay_amount: 45 });

  // Accepted work cannot be deleted
  await page.goto("/job/manage-applications");
  await ownCard(page, title)
    .getByRole("button", { name: "Job actions" })
    .click();
  await expect(page.getByRole("menuitem", { name: "Duplicate" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Delete" })).toHaveCount(0);
  await page.keyboard.press("Escape");
});

test("duplicates, closes, reopens and deletes a job", async () => {
  const page = employerPage;
  await page.goto("/job/manage-applications");
  await chooseAction(page, title, "Duplicate");
  await page.waitForURL(`**/job/create?from=${jobId}`);
  await expect(page.getByLabel("Job title")).toHaveValue(title);
  // A copy is filled in already, so any step can be opened
  await page.waitForLoadState("networkidle");
  const step = (name: string) => page.getByRole("button", { name });
  await step("Photos").click();
  await expect(page.getByRole("img", { name: "Photo 1" })).toBeVisible();
  await step("Basics").click();
  await page.getByLabel("Job title").fill(copyTitle);
  await step("Photos").click();
  await page.getByRole("button", { name: "Post job" }).click();
  await page.waitForURL(/\/job\/(?!create)[\w-]+$/);
  const copyId = new URL(page.url()).pathname.split("/").pop()!;
  expect(await photosOf(copyId)).toEqual(await photosOf(jobId));

  const isActive = async () =>
    (await one("select is_active from job where id = $1", [copyId])).is_active;
  await page.goto("/job/manage-applications");
  await chooseAction(page, copyTitle, "Close Applications");
  await expect(
    page.getByText("The job no longer takes applications")
  ).toBeVisible();
  expect(await isActive()).toBe(false);
  await page.getByRole("tab", { name: "Closed (1)" }).click();
  await chooseAction(page, copyTitle, "Reopen Applications");
  await expect(
    page.getByText("The job takes applications again")
  ).toBeVisible();
  expect(await isActive()).toBe(true);

  await page.getByRole("tab", { name: /^All/ }).click();
  await chooseAction(page, copyTitle, "Delete");
  // Backing out leaves the page usable
  await page.getByRole("button", { name: "Keep Job" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await chooseAction(page, copyTitle, "Delete");
  await page.getByRole("button", { name: "Delete Job" }).click();
  await expect(page.getByText("Job deleted")).toBeVisible();
  await expect(ownCard(page, copyTitle)).toHaveCount(0);
  const response = await page.goto(`/job/${copyId}`);
  expect(response!.status()).toBe(404);
});

test("returns from the form with Cancel", async () => {
  const page = employerPage;
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Post a job", exact: true }).click();
  await page.waitForURL("**/job/create");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.waitForURL("**/dashboard");
});

test("changes and removes the profile photo", async () => {
  const page = employerPage;
  const image = async () =>
    (await one('select image from "user" where email = $1', [employer.email]))
      .image as string | null;
  await page.goto("/profile");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Change photo").setInputFiles(PHOTO);
  await expect(page.getByText("Profile photo updated")).toBeVisible();
  expect(await image()).toContain("/avatar-");
  await expect(
    page.getByRole("banner").locator('img[src*="res.cloudinary.com"]')
  ).toBeVisible();

  await page.getByRole("button", { name: "Remove photo" }).click();
  await expect(page.getByText("Profile photo removed")).toBeVisible();
  expect(await image()).toBeNull();
});

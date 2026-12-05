import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import {
  createTestPool,
  latestEmailOtp,
  removeTestData,
  resetRateLimits,
} from "../support/db";
import {
  fillJobBasics,
  login,
  makeUser,
  newPage,
  nextStep,
  pickNextMonth15,
  pickPlace,
  register,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const employer = makeUser("emp", stamp);
const worker = makeUser("wrk", stamp);
const jobTitle = `E2E job ${stamp}`;
const localTitle = `E2E onsite ${stamp}`;
const STREET = "12 Quietbrook Lane";
const pageErrors: string[] = [];

let pool: Pool;
let employerPage: Page;
let workerPage: Page;
let jobId: string;
let localJobId: string;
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
  await expect(page.getByText("Getting started")).toBeVisible();
  await page.context().close();
});

test("posts a job", async () => {
  const page = employerPage;
  await page.goto("/job/create");
  await fillJobBasics(page, jobTitle);
  await page.getByRole("button", { name: "Add working hours" }).click();
  await nextStep(page, "Pay and visibility");
  await page.getByPlaceholder("0.00").fill("25");
  await pickNextMonth15(page, "Application deadline");
  await expect(page.getByLabel("Application deadline")).toContainText(" 15, ");

  // The browser's own calendar: today, and the 15th of next month
  const expected = await page.evaluate(() => {
    const text = (d: Date) =>
      [d.getFullYear(), d.getMonth() + 1, d.getDate()]
        .map((part) => String(part).padStart(2, "0"))
        .join("-");
    const now = new Date();
    return {
      today: text(now),
      deadline: text(new Date(now.getFullYear(), now.getMonth() + 1, 15)),
    };
  });

  await nextStep(page, "Photos");
  await page.getByRole("button", { name: "Post job" }).click();
  await expect(page.getByText("Job created successfully")).toBeVisible();
  // Straight to the new job
  await page.waitForURL(/\/job\/(?!create)[\w-]+$/);

  const result = await pool.query(
    "select id, start_date::text, expires_at::text from job where title = $1",
    [jobTitle]
  );
  expect(result.rows[0]).toMatchObject({
    start_date: expected.today,
    expires_at: expected.deadline,
  });
  jobId = result.rows[0].id;
});

test("posts an on-site job at a picked place", async () => {
  const page = employerPage;
  await page.goto("/job/create");
  await fillJobBasics(page, localTitle);
  await page.getByLabel("Workplace").click();
  await page.getByRole("option", { name: "on-site" }).click();
  await page.getByRole("button", { name: "Add working hours" }).click();

  // Typed text alone is not enough
  await page.getByLabel("Exact address").fill(STREET);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByText("Pick a location from the suggestions")
  ).toBeVisible();

  const find = page.getByLabel("Find the location");
  await pickPlace(page, find, "Kebon", /Kebon Jeruk/);
  await expect(find).toHaveValue("Kebon Jeruk, Jakarta");
  await page.getByLabel("Exact address").fill(STREET);
  await nextStep(page, "Pay and visibility");
  await page.getByPlaceholder("0.00").fill("30");
  await nextStep(page, "Photos");
  await page.getByRole("button", { name: "Post job" }).click();
  await page.waitForURL(/\/job\/(?!create)[\w-]+$/);
  localJobId = new URL(page.url()).pathname.split("/").pop()!;

  const result = await pool.query(
    "select address, area, latitude::float8, longitude::float8 from job where id = $1",
    [localJobId]
  );
  expect(result.rows[0]).toEqual({
    address: STREET,
    area: "Kebon Jeruk, Jakarta",
    latitude: -6.1925,
    longitude: 106.7691,
  });
  // The owner sees the exact address and its pin
  await expect(page.getByText(STREET)).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Map of the job address" })
  ).toBeVisible();
});

test("shows the public only the area of a job", async ({ browser }) => {
  const page = await newPage(browser, pageErrors);
  await page.goto(`/job/${localJobId}`);
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("img", { name: "Map of the job area" })
  ).toBeVisible();
  await expect(
    page.getByText("The exact address is shared once you are accepted.")
  ).toBeVisible();
  await expect(page.getByText("Kebon Jeruk, Jakarta").first()).toBeVisible();
  const html = await page.content();
  expect(html).not.toContain("Quietbrook");
  expect(html).not.toContain("106.7691");
  await page.context().close();
});

test("searches by keyword and place from the home page", async ({
  browser,
}) => {
  const page = await newPage(browser, pageErrors);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Find small jobs near you" })
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("What job are you looking for?").fill(stamp);
  const where = page.getByLabel("Where?");
  await pickPlace(page, where, "Kebon", /Kebon Jeruk/);
  await page
    .getByRole("search")
    .getByRole("button", { name: "Search" })
    .click();

  await page.waitForURL("**/job?**");
  const params = new URL(page.url()).searchParams;
  expect(params.get("q")).toBe(stamp);
  expect([params.get("lat"), params.get("lon")]).toEqual(["-6.19", "106.77"]);

  const local = page.getByRole("heading", { name: localTitle });
  const remote = page.getByRole("heading", { name: jobTitle });
  await expect(local).toBeVisible();
  await expect(remote).toBeHidden();
  // An American browser starts with miles; the choice can be changed
  await expect(page.getByText("· < 1 mi")).toBeVisible();
  await page.getByRole("radio", { name: "km", exact: true }).click();
  await expect(page.getByText("· < 1 km")).toBeVisible();

  await page.getByLabel("Include remote jobs").check();
  await expect(remote).toBeVisible();

  // The search and the unit survive a reload
  await page.reload();
  await expect(page.getByText("· < 1 km")).toBeVisible();
  await expect(remote).toBeVisible();
  await expect(page.getByLabel("Where?")).toHaveValue("Kebon Jeruk, Jakarta");
  await page.context().close();
});

test("searches from the navbar", async () => {
  const page = workerPage;
  await page.goto("/dashboard");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Search jobs").fill(localTitle);
  await page.getByLabel("Search jobs").press("Enter");
  await page.waitForURL("**/job?q=**");
  await expect(page.getByRole("heading", { name: localTitle })).toBeVisible();
});

test("lists saved jobs on their own page", async () => {
  const page = workerPage;
  await page.goto(`/job/${localJobId}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Save job" }).click();
  await expect(page.getByText("Job saved successfully")).toBeVisible();

  await page.goto("/saved");
  await expect(page.getByRole("heading", { name: localTitle })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Remove from saved jobs" }).click();
  await expect(
    page.getByText("You have not saved any jobs yet.")
  ).toBeVisible();
});

test("explains what is missing from an incomplete job", async () => {
  const page = employerPage;
  await page.goto("/job/create");
  await page.waitForLoadState("networkidle");
  const next = page.getByRole("button", { name: "Next", exact: true });
  await next.click();
  await expect(page.getByText("Job title is required")).toBeVisible();
  await fillJobBasics(page, "Half a job");
  await next.click();
  await expect(
    page.getByText("At least one schedule entry is required")
  ).toBeVisible();
});

test("loads the job list one page at a time", async () => {
  await pool.query(
    `insert into job (id, user_id, title, category, job_type, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select 'e2e-more-' || $2 || i, id, 'E2E filler ' || i, 'Other', 'One-time', 'remote', 5, 'Hourly',
            '[{"day":"Monday","startTime":"09:00","endTime":"10:00"}]', current_date + 3, current_date + 3, 1, true, true, current_date + 30, now() - interval '1 day' - (i || ' minutes')::interval
       from "user", generate_series(1, 14) i where email = $1`,
    [employer.email, stamp]
  );

  const page = workerPage;
  await page.goto("/job");
  await expect(
    page.getByRole("status").filter({ hasText: /^\d+ jobs$/ })
  ).toBeVisible();
  const cards = page.locator("[data-job]");
  await expect(cards).toHaveCount(12);

  await page.getByRole("button", { name: "Load more" }).click();
  await expect(cards).not.toHaveCount(12);
  await expect(page.getByText("E2E filler 14", { exact: true })).toBeVisible();

  await pool.query("delete from job where id like 'e2e-more-%'");
});

test("remembers a saved job", async () => {
  const page = workerPage;
  await page.goto(`/job/${jobId}`);
  const save = page.getByRole("button", { name: "Save job" });
  const saved = page.getByRole("button", { name: "Remove from saved jobs" });
  await page.waitForLoadState("networkidle");
  await save.click();
  await expect(page.getByText("Job saved successfully")).toBeVisible();
  await expect(saved).toBeEnabled();

  // Both the list and the detail page show it after a reload
  await page.goto("/job");
  const card = page.locator(`[data-job="${jobId}"]`);
  const savedCard = card.getByRole("button", {
    name: "Remove from saved jobs",
  });
  await expect(savedCard).toBeVisible();
  await page.waitForLoadState("networkidle");
  await savedCard.click();
  await expect(page.getByText("Job unsaved successfully")).toBeVisible();
  await page.reload();
  await expect(card.getByRole("button", { name: "Save job" })).toBeVisible();
});

test("shows a not-found page for jobs that do not exist", async () => {
  for (const url of [
    "/job/no-such-job",
    "/job/manage-applications/no-such-job",
  ]) {
    const response = await workerPage.goto(url);
    expect(response!.status(), url).toBe(404);
    await expect(
      workerPage.getByText("We could not find that page.")
    ).toBeVisible();
  }
});

test("filters the job list by location", async () => {
  const page = workerPage;
  await page.goto("/job");
  await expect(page.getByText(jobTitle)).toBeVisible();
  const location = page.getByRole("combobox", { name: "Workplace" });

  await location.click();
  await page.getByRole("option", { name: "on-site" }).click();
  await expect(page.getByText(jobTitle)).toBeHidden();

  await location.click();
  await page.getByRole("option", { name: "remote" }).click();
  await expect(page.getByText(jobTitle)).toBeVisible();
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
  await page.goto(`/job/${jobId}`);
  await page.getByRole("button", { name: "Apply Now" }).click();
  await page.getByPlaceholder(/Tell the employer why/).fill("too short");
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(
    page.getByText("Cover letter must be at least 20 characters")
  ).toBeVisible();
  await page
    .getByPlaceholder(/Tell the employer why/)
    .fill("I have done this kind of work many times before.");
  await page.getByRole("button", { name: "Send application" }).click();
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

test("blocks users from writing protected profile fields", async ({
  baseURL,
}) => {
  for (const data of [
    { bio: "set directly" },
    { phoneNumber: "+628999999999" },
    { isAcceptingJobs: false },
    { image: "https://example.com/tracker.png" },
  ]) {
    const response = await workerPage.request.post("/api/auth/update-user", {
      data,
      headers: { origin: baseURL! },
    });
    expect(response.status(), JSON.stringify(data)).toBe(400);
  }
});

test("lets guests browse, and asks them to log in to act", async ({
  browser,
}) => {
  const page = await newPage(browser, pageErrors);
  await page.goto("/job");
  await expect(page.getByText(jobTitle).first()).toBeVisible();

  const response = await page.goto(`/job/${jobId}`);
  expect(response!.status()).toBe(200);
  expect(response!.headers()["x-frame-options"]).toBe("DENY");
  await expect(
    page.getByRole("link", { name: "Log in to apply" })
  ).toBeVisible();
  const html = await page.content();
  expect(html).not.toContain(employer.email);

  await page.getByRole("heading", { name: jobTitle }).waitFor();
  await page.waitForLoadState("networkidle");
  await page.locator("button:has(svg.lucide-heart)").first().click();
  await page.waitForURL("**/login");
  await page.context().close();
});

test("sends guests from private pages to the login page", async ({
  browser,
}) => {
  const page = await newPage(browser, pageErrors);
  for (const url of [
    "/dashboard",
    "/profile",
    "/profile/settings",
    "/job/create",
    "/job/manage-applications",
    "/saved",
    "/applications",
    "/earnings",
    "/messages",
    "/admin",
    "/users/someone",
    "/otp-verification",
  ]) {
    await page.goto(url);
    expect(new URL(page.url()).pathname, url).toBe("/login");
  }
  await page.context().close();
});

test("emails a new code when an unverified user asks to verify", async () => {
  await pool.query(
    'update "user" set email_verified = false where email = $1',
    [employer.email]
  );
  await employerPage.goto("/profile/settings");
  await employerPage
    .getByRole("button", { name: "Verify", exact: true })
    .click();
  await employerPage.waitForURL("**/otp-verification");
  await employerPage
    .locator("input[data-input-otp]")
    .fill(await latestEmailOtp(pool, employer.email));
  await employerPage.getByRole("button", { name: "Verify OTP" }).click();
  await employerPage.waitForURL((url) => url.pathname === "/");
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
  await expect(
    employerPage.getByRole("button", { name: "Accept", exact: true })
  ).toBeHidden();
});

test("closes the job once its position is filled", async ({ browser }) => {
  const page = await newPage(browser, pageErrors);
  await page.goto(`/job/${jobId}`);
  await expect(
    page.getByRole("button", { name: "Position Filled" })
  ).toBeDisabled();
  await page.goto("/job");
  await page.getByRole("heading", { name: "Find work" }).waitFor();
  await expect(page.getByText(jobTitle)).toBeHidden();
  await page.context().close();
});

test("edits the profile without breaking sign-in", async ({ browser }) => {
  const page = employerPage;
  const renamed = `E2ERenamed${stamp}`;
  await page.goto("/profile");
  await page.getByRole("button", { name: "Edit about" }).click();

  // The form starts with what is already saved
  await expect(page.getByLabel("First Name")).toHaveValue("End");
  await expect(page.getByLabel("Last Name")).toHaveValue("Tester");
  await expect(page.getByLabel("Username")).toHaveValue(employer.username);

  await page.getByLabel("Username").fill(worker.username);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/already taken/i)).toBeVisible();

  await page.getByLabel("Username").fill(renamed);
  await page.getByLabel("Last Name").fill("");
  await page.getByLabel("Bio").fill("Updated by a test");
  await pickPlace(
    page,
    page.getByPlaceholder("City or neighbourhood"),
    "Dago",
    /Dago/
  );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Profile updated successfully")).toBeVisible();
  // The section goes back to showing what was saved
  await expect(page.getByRole("region", { name: "About" })).toContainText(
    "Updated by a test"
  );

  const result = await pool.query(
    'select username, name, bio, location, latitude::float8, longitude::float8 from "user" where email = $1',
    [employer.email]
  );
  expect(result.rows[0]).toEqual({
    username: renamed.toLowerCase(),
    name: "End",
    bio: "Updated by a test",
    location: "Dago, Bandung",
    latitude: -6.885,
    longitude: 107.6137,
  });
  // The home page now starts from there
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Jobs near Dago, Bandung" })
  ).toBeVisible();

  await resetRateLimits(pool);
  const other = await newPage(browser, pageErrors);
  await login(other, { ...employer, username: renamed });
  await other.context().close();
});

test("saves availability, accepting status and skills", async () => {
  const page = employerPage;
  const saved = async (query: string) =>
    (await pool.query(query, [employer.email])).rows[0];
  await page.goto("/profile");

  await page.waitForLoadState("networkidle");
  const availability = page.getByRole("region", { name: "Availability" });
  await page.getByRole("button", { name: "Edit availability" }).click();
  const accepting = page.getByRole("switch", { name: "Accepting new jobs" });
  await expect(accepting).toBeChecked();
  await page.getByRole("checkbox", { name: "Monday" }).click();
  await accepting.click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByText("Availability updated successfully")
  ).toBeVisible();
  await expect(availability).toContainText("Monday");
  await expect(accepting).toHaveCount(0);
  // Only the day that was ticked is recorded
  expect(
    await saved(
      'select day_of_week, is_busy from user_availability a join "user" u on u.id = a.user_id where u.email = $1'
    )
  ).toEqual({ day_of_week: "Monday", is_busy: false });

  expect(
    await saved('select is_accepting_jobs from "user" where email = $1')
  ).toEqual({ is_accepting_jobs: false });

  await page.getByRole("button", { name: "Edit skills" }).click();
  await page.getByLabel("New skill").fill("Gardening");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Skills updated successfully")).toBeVisible();
  await expect(page.getByRole("region", { name: "Skills" })).toContainText(
    "Gardening · 1 year"
  );
  expect(await saved('select skills from "user" where email = $1')).toEqual({
    skills: [{ name: "Gardening", years: 1 }],
  });
});

test("renders the signed-in pages", async () => {
  for (const [url, text] of [
    ["/profile", "What other members see about you."],
    ["/profile/settings", "Change password"],
    ["/dashboard", "Upcoming work"],
    ["/job/manage-applications", "My Jobs"],
    ["/saved", "Saved Jobs"],
    ["/applications", "My Applications"],
    ["/earnings", "Earnings"],
    ["/messages", "Messages"],
  ]) {
    await employerPage.goto(url);
    // The navigation repeats some of these words, hidden at this size
    await expect(
      employerPage.getByText(text).filter({ visible: true }).first()
    ).toBeVisible();
  }
});

test("signs out through the navbar menu", async () => {
  const page = employerPage;
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: /sign out/i }).click();
  await page.waitForURL("**/login");
});

test("shows login errors and limits repeated attempts", async ({ browser }) => {
  await resetRateLimits(pool);
  const page = await newPage(browser, pageErrors);
  await page.goto("/login");
  await page.getByLabel("Username").fill(worker.username);
  await page.getByLabel("Password").fill("not-the-password");
  const submit = page
    .getByRole("button", { name: "Login", exact: true })
    .last();

  await submit.click();
  await expect(
    page.getByText(/invalid username or password/i).first()
  ).toBeVisible();

  const limited = page.getByText(/too many attempts/i).first();
  for (
    let attempt = 0;
    attempt < 6 && !(await limited.isVisible());
    attempt++
  ) {
    await expect(submit).toBeEnabled();
    await submit.click();
    await page.waitForTimeout(700);
  }
  await expect(limited).toBeVisible();
  await page.context().close();
});

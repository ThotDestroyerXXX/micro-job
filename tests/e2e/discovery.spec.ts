import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { greetingFor } from "../../src/modules/dashboard/utils/greeting";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { fillJobBasics, makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const boss = makeUser("boss", stamp);
const seeker = makeUser("seek", stamp);
const SKILL = "Kitewright";
const mondays = { id: `e2e-mon-${stamp}`, title: `E2E mondays ${stamp}` };
const midweek = { id: `e2e-mid-${stamp}`, title: `E2E midweek ${stamp}` };
const pageErrors: string[] = [];

let pool: Pool;
let bossPage: Page;
let seekerPage: Page;

async function addJob(
  job: typeof mondays,
  days: string[],
  level: string,
  skills: string[]
) {
  await pool.query(
    `insert into job (id, user_id, title, short_description, description, location_type, area, address, latitude, longitude, job_type, experience_level, schedule, required_skills, pay_amount, pay_type, preferred_payment_method, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $2, id, $3, 'Work used by a test', 'Work used by a browser test.', 'on-site', 'Test Reef', '1 Test Street', -35.5, -120.5, 'Recurring', $4, $5, $6, 20, 'Hourly', 'Cash', current_date + 7, current_date + 40, 2, true, true, current_date + 30, now()
       from "user" where email = $1`,
    [
      boss.email,
      job.id,
      job.title,
      level,
      JSON.stringify(
        days.map((day) => ({ day, startTime: "09:00", endTime: "10:00" }))
      ),
      JSON.stringify(skills),
    ]
  );
}

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  bossPage = await newPage(browser, pageErrors);
  seekerPage = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  await bossPage?.context().close();
  await seekerPage?.context().close();
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

const heading = (title: string) =>
  seekerPage.getByRole("heading", { name: title });

test("sets up an employer and a worker with free days", async () => {
  await register(bossPage, pool, boss);
  await register(seekerPage, pool, seeker);
  await pool.query(
    `update "user" set name = 'Sari Seeker', latitude = -35.5, longitude = -120.5, skills = $2 where email = $1`,
    [seeker.email, JSON.stringify([{ name: SKILL, years: 2 }])]
  );
  for (const [day, isBusy] of [
    ["Monday", false],
    ["Wednesday", true],
  ] as const) {
    await pool.query(
      `insert into user_availability (id, user_id, day_of_week, is_busy)
       select $1, id, $3, $4 from "user" where email = $2`,
      [randomUUID(), seeker.email, day, isBusy]
    );
  }
  await addJob(mondays, ["Monday"], "Entry Level", [SKILL]);
  await addJob(midweek, ["Monday", "Wednesday"], "Expert", []);
});

test("filters jobs by experience and free days", async () => {
  const page = seekerPage;
  await page.goto(`/job?q=${stamp}`);
  await expect(heading(mondays.title)).toBeVisible();
  await expect(heading(midweek.title)).toBeVisible();
  await page.waitForLoadState("networkidle");

  await page.getByRole("combobox", { name: "Your Experience" }).click();
  await page.getByRole("option", { name: "Entry Level" }).click();
  await page.waitForURL("**level=Entry**");
  await expect(heading(midweek.title)).toBeHidden();
  await expect(heading(mondays.title)).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(heading(midweek.title)).toBeVisible();

  const fits = page.getByLabel("Fits my availability");
  await fits.check();
  await page.waitForURL("**fits=1**");
  await expect(heading(midweek.title)).toBeHidden();
  await page.reload();
  await expect(fits).toBeChecked();
  await expect(heading(mondays.title)).toBeVisible();
  await expect(heading(midweek.title)).toBeHidden();
});

test("says on the job page whether the days fit", async () => {
  await seekerPage.goto(`/job/${midweek.id}`);
  await expect(
    seekerPage.getByText("You are free 1 of 2 job days")
  ).toBeVisible();
  await seekerPage.goto(`/job/${mondays.id}`);
  await expect(seekerPage.getByText("Fits your free days")).toBeVisible();
});

test("greets by the clock and recommends jobs", async () => {
  const page = seekerPage;
  await page.goto("/dashboard");
  const hour = await page.evaluate(() => new Date().getHours());
  await expect(
    page.getByRole("heading", { name: `${greetingFor(hour)}, Sari` })
  ).toBeVisible();
  await expect(page.getByText(mondays.title)).toBeVisible();
  await expect(page.getByText(/^1 of 1 skill · /).first()).toBeVisible();
});

test("pauses recommendations and reminds a worker who is not taking work", async () => {
  const page = seekerPage;
  await page.goto("/profile");
  await expect(page.getByText("Phone Verified")).toHaveCount(0);
  const accepting = page.getByRole("switch", { name: "Accepting New Jobs" });
  await page.waitForLoadState("networkidle");
  await accepting.click();
  await expect(accepting).not.toBeChecked();
  await expect
    .poll(
      async () =>
        (
          await pool.query(
            'select is_accepting_jobs from "user" where email = $1',
            [seeker.email]
          )
        ).rows[0].is_accepting_jobs
    )
    .toBe(false);

  await page.goto("/dashboard");
  await expect(page.getByText("so nothing is suggested")).toBeVisible();

  await page.goto(`/job/${midweek.id}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Apply Now" }).click();
  await expect(page.getByRole("dialog").getByRole("note")).toContainText(
    "switched off"
  );
  await page
    .getByPlaceholder(/Tell the employer why/)
    .fill("I have done this kind of work many times before.");
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(
    page.getByText("Job application submitted successfully")
  ).toBeVisible();
});

test("shows the employer the fit, and the worker what is coming", async () => {
  const page = bossPage;
  await page.goto(`/job/manage-applications/${midweek.id}`);
  await expect(page.getByText("Free 1 of 2 job days")).toBeVisible();
  await expect(page.getByText("Not taking new work")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "View Details" }).click();
  const details = page.getByRole("dialog");
  await expect(details.getByText("Not taking new work")).toBeVisible();
  await expect(details.getByText("This job")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(
    page.getByText(/Application status updated successfully/)
  ).toBeVisible();

  await seekerPage.goto("/dashboard");
  const upcoming = seekerPage.getByRole("link", {
    name: new RegExp(midweek.title),
  });
  await expect(upcoming).toContainText("Starts later");
  await upcoming.click();
  await seekerPage.waitForURL("**/applications?tab=accepted");
  await expect(
    seekerPage.getByRole("tab", { name: /^Accepted/ })
  ).toHaveAttribute("aria-selected", "true");
});

test("asks for working hours but no weekday when posting", async () => {
  const page = bossPage;
  await page.goto("/job/create");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Job type").click();
  await expect(page.getByRole("option")).toHaveText([
    "One-time",
    "Recurring",
    "Project-based",
  ]);
  await page.keyboard.press("Escape");
  await fillJobBasics(page, "Hours only");
  await page.getByRole("button", { name: "Add working hours" }).click();
  await expect(page.getByText("Working hours")).toBeVisible();
  await expect(page.getByText("Day", { exact: true })).toHaveCount(0);
});

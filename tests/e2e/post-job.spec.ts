import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import {
  currentStep,
  makeUser,
  newPage,
  nextStep,
  register,
} from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const poster = makeUser("steps", stamp);
const title = `E2E stepped ${stamp}`;
const pageErrors: string[] = [];

let pool: Pool;
let page: Page;

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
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

const step = (name: string) =>
  page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name });
const next = () => page.getByRole("button", { name: "Next", exact: true });
const posted = async () =>
  (
    await pool.query(
      "select job_type, schedule, required_skills from job where title = $1",
      [title]
    )
  ).rows;

async function expectNoSidewaysScroll() {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("holds each step back until it is filled in", async () => {
  await register(page, pool, poster);
  await page.goto("/job/create");
  await page.waitForLoadState("networkidle");
  await expect(currentStep(page)).toContainText("Basics");
  await expect(step("Skills")).toBeDisabled();

  await next().click();
  await expect(page.getByText("Job title is required")).toBeVisible();
  await expect(currentStep(page)).toContainText("Basics");
  // The message goes as soon as the field is put right
  await page.getByLabel("Job title").fill(title);
  await expect(page.getByText("Job title is required")).toBeHidden();

  await page.getByLabel("Short description").fill("A short test description");
  await page
    .getByLabel("Description", { exact: true })
    .fill("A longer test description of the work to be done.");
  await page.getByLabel("Job type").click();
  await page.getByRole("option", { name: "Recurring" }).click();
  await expectNoSidewaysScroll();
  // Enter moves on rather than posting
  await page.getByLabel("Job title").press("Enter");
  await expect(currentStep(page)).toContainText("Skills");
  await expect(page.getByRole("heading", { name: "Skills" })).toBeFocused();
});

test("keeps what was entered when moving back and forth", async () => {
  const skill = page.getByLabel("Required skills (optional)");
  await skill.fill("Sweeping");
  await skill.press("Enter");
  await expect(currentStep(page)).toContainText("Skills");
  // Typed but not added: moving on keeps it
  await skill.fill("Raking");
  await nextStep(page, "When and where");
  await expectNoSidewaysScroll();

  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByText("Sweeping")).toBeVisible();
  await expect(page.getByText("Raking")).toBeVisible();
  await step("Basics").click();
  await expect(page.getByLabel("Job title")).toHaveValue(title);
  await step("When and where").click();

  await page.getByRole("button", { name: "Weekdays, 9 to 5" }).click();
  await expect(page.getByRole("switch", { name: "Friday" })).toBeChecked();
  await expectNoSidewaysScroll();
  await nextStep(page, "Pay and visibility");
  await page.getByPlaceholder("0.00").fill("18");
  await expectNoSidewaysScroll();
});

test("does not post on a double click, and returns to what is wrong", async () => {
  await next().dblclick();
  await expect(currentStep(page)).toContainText("Photos");
  await page.waitForTimeout(1000);
  expect(await posted()).toHaveLength(0);

  await step("Basics").click();
  await page.getByLabel("Job title").fill("");
  await step("Photos").click();
  await page.getByRole("button", { name: "Post job" }).click();
  await expect(currentStep(page)).toContainText("Basics");
  await expect(page.getByText("Job title is required")).toBeVisible();
  expect(await posted()).toHaveLength(0);

  await page.getByLabel("Job title").fill(title);
  await step("Photos").click();
  await expectNoSidewaysScroll();
  await page.getByRole("button", { name: "Post job" }).click();
  await page.waitForURL(/\/job\/(?!create)[\w-]+$/);

  const [job] = await posted();
  expect(job.job_type).toBe("Recurring");
  expect(job.schedule.map((slot: { day: string }) => slot.day)).toEqual([
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
  ]);
  expect(job.required_skills).toEqual(["Sweeping", "Raking"]);
});

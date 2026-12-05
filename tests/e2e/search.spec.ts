import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { newPage } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const owner = `e2e-map-${stamp}`;
// A job title is whatever a member types, markup included
const hostile = `Mapped ${stamp} <img src=x onerror="window.pwned=1">`;
const twin = `Mapped ${stamp} twin`;
const alone = `Mapped ${stamp} alone`;
const pageErrors: string[] = [];

let pool: Pool;
let page: Page;

async function addJob(
  key: string,
  title: string,
  pay: number,
  at: [number, number]
) {
  await pool.query(
    `insert into job (id, user_id, title, category, job_type, location_type, area, address, latitude, longitude, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, 'Pet Care', 'One-time', 'on-site', 'Pin Harbour', '1 Hidden Quay', $5, $6, $4, 'Fixed Price', '[]', current_date + 3, current_date + 3, 1, true, true, current_date + 30, now())`,
    [`${owner}-${key}`, owner, title, pay, ...at]
  );
}

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Mara Mapper', $2, true, now(), now())`,
    [owner, `${owner}@example.com`]
  );
  await addJob("hostile", hostile, 31, [-41.5, -130.5]);
  await addJob("twin", twin, 32, [-41.5, -130.5]);
  await addJob("alone", alone, 33, [-41.6, -130.6]);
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

const map = () => page.getByRole("region", { name: "Map of the results" });
const row = (title: string) =>
  page
    .locator("[data-job]")
    .filter({ has: page.getByRole("heading", { name: title }) });

test("pins the results beside the list, and links the two", async () => {
  await page.goto(`/job?q=${stamp}`);
  await expect(row(alone)).toBeVisible();
  // Two jobs share a spot and so a pin
  const shared = map().getByText("2 jobs", { exact: true });
  const single = map().getByText("$33.00", { exact: true });
  await expect(shared).toBeVisible();
  await expect(single).toHaveAttribute("data-active", "false");

  await row(alone).hover();
  await expect(single).toHaveAttribute("data-active", "true");
  await expect(shared).toHaveAttribute("data-active", "false");

  await shared.click();
  // The title is shown as written, never run as markup
  await expect(map().getByRole("link", { name: hostile })).toBeVisible();
  expect(
    await page.evaluate(() => (window as { pwned?: number }).pwned)
  ).toBeUndefined();
  // Only the rounded area is ever shown
  expect(await page.content()).not.toContain("Hidden Quay");

  await map().getByRole("link", { name: twin }).click();
  await page.waitForURL(`**/job/${owner}-twin`);
});

test("shows one of list and map on a smaller screen", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/job?q=${stamp}`);
  await expect(row(alone)).toBeVisible();
  await expect(map()).toHaveCount(0);

  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(map().getByText("2 jobs", { exact: true })).toBeVisible();
  await expect(row(alone)).toBeHidden();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(row(alone)).toBeVisible();
});

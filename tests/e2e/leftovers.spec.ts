import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const reader = makeUser("read", stamp);
const short = { id: `e2e-short-${stamp}`, text: "Water two plants." };
const long = {
  id: `e2e-long-${stamp}`,
  text: Array.from(
    { length: 12 },
    (_, line) => `Step ${line + 1}: carry another box up the stairs.`
  ).join("\n"),
};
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

test("offers more of a description only when some is cut off", async () => {
  await register(page, pool, reader);
  for (const job of [short, long]) {
    await pool.query(
      `insert into job (id, user_id, title, description, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
       select $2, id, 'Described job', $3, 'remote', 10, 'Fixed Price', '[]', current_date + 1, current_date + 2, 1, true, true, current_date + 30, now()
         from "user" where email = $1`,
      [reader.email, job.id, job.text]
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const more = page.getByRole("button", { name: "Read more..." });
  const less = page.getByRole("button", { name: "Show less" });

  await page.goto(`/job/${short.id}`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(short.text)).toBeVisible();
  await expect(more).toHaveCount(0);

  await page.goto(`/job/${long.id}`);
  await page.waitForLoadState("networkidle");
  const heightOf = () =>
    page
      .getByText("Step 1:")
      .locator("..")
      .evaluate((box) => box.getBoundingClientRect().height);
  const shortened = await heightOf();
  await more.click();
  await expect(less).toBeVisible();
  expect(await heightOf()).toBeGreaterThan(shortened * 2);
  await less.click();
  await expect(more).toBeVisible();
  expect(await heightOf()).toBe(shortened);
});

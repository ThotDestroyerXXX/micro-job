import { expect, test } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const owner = makeUser("front", stamp);
const job = { id: `e2e-front-${stamp}`, title: `E2E front ${stamp}` };
const pageErrors: string[] = [];

let pool: Pool;

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  const page = await newPage(browser, pageErrors);
  await register(page, pool, owner);
  await page.context().close();
  await pool.query(
    `insert into job (id, user_id, title, category, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $2, id, $3, 'Pet Care', 'remote', 15, 'Fixed Price', '[]', current_date + 2, current_date + 2, 1, true, true, current_date + 30, now()
       from "user" where email = $1`,
    [owner.email, job.id, job.title]
  );
});

test.afterAll(async () => {
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

test("leads from the front page to a category's jobs", async ({ browser }) => {
  const page = await newPage(browser, pageErrors);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: job.title })).toBeVisible();
  const category = page.getByRole("link", { name: /^Pet Care \d+ jobs?$/ });
  await expect(category).toBeVisible();
  await page.waitForLoadState("networkidle");
  await category.click();
  await page.waitForURL("**/job?**");
  expect(new URL(page.url()).searchParams.get("category")).toBe("Pet Care");
  await expect(page.getByRole("heading", { name: job.title })).toBeVisible();
  await page.context().close();
});

test("draws the tab icon and the picture of a shared link", async ({
  browser,
}) => {
  const page = await newPage(browser, pageErrors);
  await page.goto("/");
  const icon = await page
    .locator('link[rel="icon"]')
    .first()
    .getAttribute("href");
  // A job's own picture is checked with what search engines are told
  for (const address of [icon!, "/opengraph-image"]) {
    const response = await page.request.get(address);
    expect(response.status(), address).toBe(200);
    expect(response.headers()["content-type"], address).toBe("image/png");
  }
  await page.context().close();
});

test("keeps the sign-in pages inside a narrow screen", async ({ browser }) => {
  const page = await newPage(browser, pageErrors);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const [url, title] of [
    ["/", "Small jobs near you."],
    ["/login", "Log in"],
    ["/register", "Register"],
    ["/forgot-password", "Reset your password"],
  ]) {
    await page.goto(url);
    await expect(
      page.getByRole("heading", { level: 1, name: title })
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      ),
      `${url} scrolls sideways`
    ).toBeLessThanOrEqual(0);
  }
  await page.context().close();
});

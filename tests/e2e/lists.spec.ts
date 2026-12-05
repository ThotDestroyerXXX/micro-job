import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const boss = makeUser("many", stamp);
const hand = makeUser("busy", stamp);
const base = `e2e-list-${stamp}`;
const thread = `${base}-app-00`;
const pageErrors: string[] = [];

let pool: Pool;
let bossPage: Page;
let handPage: Page;
let bossId = "";
let handId = "";

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  bossPage = await newPage(browser, pageErrors);
  handPage = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  await bossPage?.context().close();
  await handPage?.context().close();
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

const idOf = async (email: string) =>
  (await pool.query('select id from "user" where email = $1', [email])).rows[0]
    .id as string;

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
  expect(overflow, `${page.url()} scrolls sideways`).toBeLessThanOrEqual(0);
}

const more = (page: Page, name = "Load More") =>
  page.getByRole("button", { name, exact: true });

test("fills a worker's lists", async () => {
  await register(bossPage, pool, boss);
  await register(handPage, pool, hand);
  [bossId, handId] = [await idOf(boss.email), await idOf(hand.email)];

  // 25 jobs, all saved: 12 completed and reviewed, 7 accepted, 6 pending
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $1 || '-job-' || to_char(n, 'FM00'), $2, 'Listed ' || to_char(n, 'FM00'), 'remote', 20, 'Fixed Price', '[]',
            current_date + 1, current_date + 2, 3, true, true, current_date + 30, (now() at time zone 'utc') - make_interval(mins => n)
       from generate_series(0, 24) n`,
    [base, bossId]
  );
  await pool.query(
    `insert into job_favorite (id, user_id, job_id, created_at)
     select $1 || '-fav-' || to_char(n, 'FM00'), $2, $1 || '-job-' || to_char(n, 'FM00'), (now() at time zone 'utc') - make_interval(mins => n)
       from generate_series(0, 24) n`,
    [base, handId]
  );
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, completed_at, employer_rating, employer_review, worker_rating, worker_review, created_at)
     select $1 || '-app-' || to_char(n, 'FM00'), $1 || '-job-' || to_char(n, 'FM00'), $2,
            (case when n < 6 then 'applied' when n < 13 then 'accepted' else 'completed' end)::application_status,
            (now() at time zone 'utc') - make_interval(mins => n),
            case when n >= 6 then now() end,
            case when n >= 13 then (now() at time zone 'utc') - make_interval(mins => n) end,
            case when n >= 13 then 5 end, case when n >= 13 then 'Review number ' || n end,
            case when n >= 13 then 4 end, case when n >= 13 then 'Fair' end, now()
       from generate_series(0, 24) n`,
    [base, handId]
  );
  await pool.query(
    `insert into message (id, application_id, sender_id, body, created_at)
     select $1 || '-msg-' || to_char(n, 'FM000'), $2, $3, 'chat line ' || to_char(n, 'FM000'), (now() at time zone 'utc') - make_interval(secs => 200 - n)
       from generate_series(0, 69) n`,
    [base, thread, bossId]
  );
  await pool.query(
    `insert into notification (id, user_id, type, title, body, link, created_at)
     select $1 || '-note-' || to_char(n, 'FM00'), $2, 'job_changed', 'Update ' || to_char(n, 'FM00'), 'Something changed', '/job', (now() at time zone 'utc') - make_interval(mins => n)
       from generate_series(0, 23) n`,
    [base, handId]
  );
});

test("loads more applications, by tab", async () => {
  const page = handPage;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/applications");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("tab", { name: "All (25)" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(20);
  await more(page, "Load more").click();
  await expect(page.getByRole("article")).toHaveCount(25);
  await expect(more(page, "Load more")).toBeHidden();
  await expectNoSidewaysScroll(page);

  await page.getByRole("tab", { name: "Accepted (7)" }).click();
  await expect(page.getByRole("article")).toHaveCount(7);
  await page.getByRole("tab", { name: "Completed (12)" }).click();
  await expect(page.getByRole("article")).toHaveCount(12);
});

test("loads more saved jobs and notifications", async () => {
  const page = handPage;
  await page.goto("/saved");
  await page.waitForLoadState("networkidle");
  const cards = page.getByRole("heading", { name: /^Listed \d\d$/ });
  await expect(cards).toHaveCount(20);
  await more(page, "Load more").click();
  await expect(cards).toHaveCount(25);
  // A heart still answers at once on the second page
  await page
    .locator("[data-job]")
    .filter({ has: page.getByRole("heading", { name: "Listed 24" }) })
    .getByRole("button")
    .first()
    .click();
  await expect(cards).toHaveCount(24);

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByText(/^Update \d\d$/)).toHaveCount(20);
  await menu.getByRole("menuitem", { name: "Load More" }).click();
  await expect(menu.getByText(/^Update \d\d$/)).toHaveCount(24);
  await expectNoSidewaysScroll(page);
  await page.keyboard.press("Escape");
});

test("keeps the dashboard short, with the rest a click away", async () => {
  const page = handPage;
  await page.goto("/dashboard");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("link", { name: /Starts later/ })).toHaveCount(5);

  // 12 unpaid pieces of work and one conversation: five show at first
  const needed = page.getByRole("region", { name: "Needs your action" });
  await expect(needed.getByRole("listitem")).toHaveCount(5);
  await needed.getByRole("button", { name: "Show all (13)" }).click();
  await expect(needed.getByRole("listitem")).toHaveCount(13);
  await expectNoSidewaysScroll(page);

  await page.getByRole("link", { name: "View all: Upcoming work" }).click();
  await expect(page.getByRole("tab", { name: "Accepted (7)" })).toHaveAttribute(
    "aria-selected",
    "true"
  );
});

test("loads earlier chat messages", async () => {
  const page = handPage;
  await page.goto(`/messages/${thread}`);
  await page.waitForLoadState("networkidle");
  const log = page.getByRole("log");
  await expect(log.getByText(/^chat line/)).toHaveCount(50);
  await expect(log.getByText("chat line 000")).toHaveCount(0);
  await more(page, "Load Earlier Messages").click();
  await expect(log.getByText(/^chat line/)).toHaveCount(70);
  await expect(more(page, "Load Earlier Messages")).toBeHidden();

  // What arrives afterwards joins them, and nothing drops out
  await pool.query(
    `insert into message (id, application_id, sender_id, body, created_at)
     values ($1, $2, $3, 'chat line new', now() at time zone 'utc')`,
    [`${base}-msg-new`, thread, bossId]
  );
  await expect(log.getByText("chat line new")).toBeVisible();
  await expect(log.getByText(/^chat line/)).toHaveCount(71);
  await expectNoSidewaysScroll(page);
});

test("loads more reviews and open jobs on a profile", async () => {
  const page = bossPage;
  await page.goto(`/users/${handId}`);
  await page.waitForLoadState("networkidle");
  const reviews = page.getByText(/^Review number \d+$/);
  await expect(reviews).toHaveCount(10);
  // Counted in full, whatever is on screen
  await expect(page.getByText("12 reviews")).toBeVisible();
  await more(page, "More Reviews").click();
  await expect(reviews).toHaveCount(12);

  await handPage.goto(`/users/${bossId}`);
  await handPage.waitForLoadState("networkidle");
  const jobs = handPage.getByRole("link", { name: /^Listed \d\d$/ });
  await expect(jobs).toHaveCount(20);
  await more(handPage, "More Jobs").click();
  await expect(jobs).toHaveCount(25);
  await expectNoSidewaysScroll(handPage);
});

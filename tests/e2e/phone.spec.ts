import { devices, expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { makeUser, newPage, register } from "./helpers";

test.use({ ...devices["Pixel 7"] });
test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const person = makeUser("phn", stamp);
const title = `E2E phone ${stamp}`;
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

const tabs = () => page.getByRole("navigation", { name: "Main" });

async function expectNoSidewaysScroll() {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
  expect(overflow, `${page.url()} scrolls sideways`).toBeLessThanOrEqual(0);
}

test("gives guests a home page and bottom navigation", async () => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Find small jobs near you" })
  ).toBeVisible();
  await expect(tabs().getByRole("link", { name: "Log in" })).toBeVisible();
  await expectNoSidewaysScroll();

  await tabs().getByRole("link", { name: "Messages" }).click();
  await page.waitForURL("**/login");
});

test("registers on a phone", async () => {
  await register(page, pool, person);
  await pool.query(
    `insert into job (id, user_id, title, category, job_type, location_type, area, address, latitude, longitude, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select 'e2e-phone-' || $2::text, id, $3, 'Pet Care', 'One-time', 'on-site', 'Kebon Jeruk, Jakarta', '1 Hidden Street', -6.1925, 106.7691, 15, 'Hourly',
            '[{"day":"Monday","startTime":"09:00","endTime":"10:00"}]', current_date + 3, current_date + 3, 1, true, true, current_date + 30, now()
       from "user" where email = $1`,
    [person.email, stamp, title]
  );
});

test("finds jobs near the phone's position", async ({ baseURL }) => {
  await page.context().grantPermissions(["geolocation"], { origin: baseURL });
  await page
    .context()
    .setGeolocation({ latitude: -6.192987, longitude: 106.769512 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByLabel("Where?")).toHaveValue("Kebon Jeruk, Jakarta");
  await page
    .getByRole("search")
    .getByRole("button", { name: "Search" })
    .click();

  await page.waitForURL("**/job?**");
  // Only a rounded position is ever put in the address bar
  expect(new URL(page.url()).searchParams.get("lat")).toBe("-6.19");
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expectNoSidewaysScroll();
});

test("filters in a slide-up panel", async () => {
  await page.goto("/job");
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Filters" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("combobox", { name: "Workplace" }).click();
  await page.getByRole("option", { name: "remote" }).click();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toBeHidden();
  await page.waitForURL("**work=remote**");
  await expect(page.getByRole("heading", { name: title })).toBeHidden();
});

test("shows work in progress and earnings on a phone", async () => {
  const boss = `e2e-phoneboss-${stamp}`;
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'A Rather Long Employer Name For A Small Screen', $2, true, now(), now())`,
    [boss, `${boss}@example.com`]
  );
  for (const [key, status] of [
    ["open", "accepted"],
    ["done", "completed"],
  ]) {
    const id = `${boss}-${key}`;
    await pool.query(
      `insert into job (id, user_id, title, location_type, area, pay_amount, pay_type, preferred_payment_method, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
       values ($1, $2, $3, 'on-site', 'Kebon Jeruk, Jakarta', 1234567.5, 'Fixed Price', 'Bank Transfer', current_date - 2, current_date + 2, 1, true, true, current_date + 30, now())`,
      [id, boss, `Averyveryverylongunbrokenjobtitle ${key}`]
    );
    await pool.query(
      `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, completion_requested_by, completion_requested_at, completion_amount, completed_at, created_at)
       select $1, $2, id, $3::application_status, now(), now(), 'employer', now(), 1234567.5, case when $3 = 'completed' then now() end, now()
         from "user" where email = $4`,
      [`${id}-app`, id, status, person.email]
    );
  }

  await page.goto("/applications");
  await expect(
    page.getByRole("button", { name: "Confirm Done" })
  ).toBeVisible();
  await expectNoSidewaysScroll();
  await page.getByRole("button", { name: "Leave a Review" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectNoSidewaysScroll();
  await page.keyboard.press("Escape");

  await page.goto("/earnings");
  await expect(
    page.getByRole("button", { name: "Mark Received" })
  ).toBeVisible();
  await expectNoSidewaysScroll();
});

test("chats and reads profiles on a phone", async () => {
  const boss = `e2e-phoneboss-${stamp}`;
  const thread = `${boss}-open-app`;
  await pool.query(
    `insert into message (id, application_id, sender_id, body, created_at)
     values ($1, $2, $3, $4, now())`,
    [
      `${thread}-m`,
      thread,
      boss,
      `Averyveryverylongunbrokenmessage${"x".repeat(120)}`,
    ]
  );
  await pool.query(
    "update \"user\" set phone_number = '+628111111111' where id = $1",
    [boss]
  );

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const messages = tabs().getByRole("link", { name: /Messages/ });
  await expect(messages).toContainText("1");
  await messages.click();
  await page.waitForURL("**/messages");
  await expectNoSidewaysScroll();

  await page.getByRole("link", { name: /A Rather Long Employer/ }).click();
  await page.waitForURL(`**/messages/${thread}`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("link", { name: "WhatsApp" })).toBeVisible();
  await expectNoSidewaysScroll();
  // The box to write in is on screen, above the navigation
  const box = (await page.getByLabel("Your message").boundingBox())!;
  const nav = (await tabs().boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
  await page.getByLabel("Your message").fill("On my way");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("log").getByText("On my way")).toBeVisible();

  await page.goto(`/users/${boss}`);
  await expect(page.getByText("Ratings & Reviews")).toBeVisible();
  await expectNoSidewaysScroll();
});

test("keeps wide content inside the screen", async () => {
  for (const url of [
    `/job/e2e-phone-${stamp}`,
    `/job/e2e-phone-${stamp}/edit`,
    `/job/manage-applications/e2e-phone-${stamp}`,
    "/job/create",
    "/saved",
    "/profile",
    "/dashboard",
    "/job/manage-applications",
  ]) {
    await page.goto(url);
    await page.waitForLoadState("networkidle").catch(() => {});
    await expectNoSidewaysScroll();
    await expect(tabs()).toBeVisible();
  }
});

test("opens notifications within the screen", async () => {
  await pool.query(
    `insert into notification (id, user_id, type, title, body, link, created_at)
     select 'e2e-note-' || $2::text, id, 'job_changed', 'Job updated: ' || repeat('long title ', 8), 'The employer changed the pay.', '/job', now()
       from "user" where email = $1`,
    [person.email, stamp]
  );
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const bell = page.getByRole("button", { name: "Notifications, 1 unread" });
  await bell.click();
  const menu = page.getByRole("menu");
  await expect(menu.getByText("The employer changed the pay.")).toBeVisible();
  const box = (await menu.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.keyboard.press("Escape");
});

test("reaches the account pages and signs out", async () => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await tabs().getByRole("button", { name: "Account" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("link", { name: "Saved jobs" }).click();
  await page.waitForURL("**/saved");
  await expect(panel).toBeHidden();

  await tabs().getByRole("button", { name: "Account" }).click();
  await panel.getByRole("button", { name: "Sign Out" }).click();
  await page.waitForURL("**/login");
});

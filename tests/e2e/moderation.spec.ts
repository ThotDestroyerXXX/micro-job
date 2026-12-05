import { createHash, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { login, makeUser, newPage, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const boss = makeUser("chief", stamp);
const hand = makeUser("hand", stamp);
const moderator = makeUser("judge", stamp);
const job = { id: `e2e-mod-${stamp}`, title: `E2E moderated ${stamp}` };
const rude = `Rude words about a worker ${stamp}`;
const pageErrors: string[] = [];

let pool: Pool;
let bossPage: Page;
let handPage: Page;
let adminPage: Page;

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  bossPage = await newPage(browser, pageErrors);
  handPage = await newPage(browser, pageErrors);
  adminPage = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  for (const page of [bossPage, handPage, adminPage]) {
    await page?.context().close();
  }
  await pool.query(
    "delete from admin_action where target_id like 'e2e-%' or admin_id is null"
  );
  await resetRateLimits(pool);
  await pool.end();
});

test.afterEach(() => {
  expect(pageErrors, "uncaught errors in the browser").toEqual([]);
});

const dialog = (page: Page) => page.getByRole("dialog");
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

/** A moderator's button, with the reason it asks for. */
async function act(page: Page, button: ReturnType<Page["getByRole"]>) {
  const label = (await button.textContent())!.trim();
  await button.click();
  await dialog(page)
    .getByLabel(/^Reason \(/)
    .fill("Checked by a moderator");
  await dialog(page).getByRole("button", { name: label }).click();
  await expect(dialog(page)).toBeHidden();
}

test("sets up finished work with a review", async () => {
  for (const [page, person, name] of [
    [bossPage, boss, "Citra Chief"],
    [handPage, hand, "Hadi Hand"],
    [adminPage, moderator, "Maya Judge"],
  ] as const) {
    await register(page, pool, person);
    await pool.query('update "user" set name = $2 where email = $1', [
      person.email,
      name,
    ]);
  }
  await pool.query(`update "user" set role = 'admin' where email = $1`, [
    moderator.email,
  ]);
  await pool.query(
    `insert into job (id, user_id, title, description, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $2, id, $3, 'Work used by a browser test.', 'remote', 25, 'Fixed Price', '[]', current_date - 2, current_date + 2, 2, true, true, current_date + 30, now()
       from "user" where email = $1`,
    [boss.email, job.id, job.title]
  );
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, completed_at, employer_rating, employer_review, employer_reviewed_at, worker_rating, worker_review, worker_reviewed_at, created_at)
     values ($1, $2, $3, 'completed', now(), now(), now() at time zone 'utc', 1, $4, now(), 5, 'A fair employer', now(), now())`,
    [`${job.id}-app`, job.id, await idOf(hand.email), rude]
  );
});

test("reports a review, which reaches the moderator", async () => {
  await handPage.goto("/profile");
  await handPage.waitForLoadState("networkidle");
  await handPage.getByRole("button", { name: "Report review" }).click();
  await dialog(handPage).getByLabel("Reason").click();
  await handPage.getByRole("option", { name: "Offensive or abusive" }).click();
  await dialog(handPage)
    .getByLabel("What happened?")
    .fill("This review is only insults.");
  await dialog(handPage).getByRole("button", { name: "Send Report" }).click();
  await expect(dialog(handPage)).toBeHidden();

  const page = adminPage;
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await page
    .getByRole("menuitem")
    .filter({ hasText: "New report about a review" })
    .first()
    .click();
  await page.waitForURL("**/admin?report=**");
  // The report the notification was about is already open
  const reported = page
    .getByRole("rowgroup", { name: "review report" })
    .filter({ hasText: rude });
  await expect(reported).toBeVisible();
  await act(page, reported.getByRole("button", { name: "Remove Review" }));
  await expect(reported).toContainText("(removed)");
  await act(page, reported.getByRole("button", { name: "Resolve" }));

  await handPage.goto("/");
  await handPage.waitForLoadState("networkidle");
  await handPage.getByRole("button", { name: /^Notifications/ }).click();
  await expect(
    handPage.getByRole("menu").getByText(/and took action/)
  ).toBeVisible();
});

test("hides and restores a job from its own page", async () => {
  const page = adminPage;
  await page.goto(`/job/${job.id}`);
  await page.waitForLoadState("networkidle");
  await act(page, page.getByRole("button", { name: "Hide Job" }));
  await expect(page.getByRole("note")).toContainText("Checked by a moderator");
  await act(page, page.getByRole("button", { name: "Restore Job" }));
  await expect(page.getByRole("button", { name: "Hide Job" })).toBeVisible();

  // Nobody else is offered the tools
  await handPage.goto(`/job/${job.id}`);
  await expect(handPage.getByText("Moderator tools")).toHaveCount(0);
});

test("finds members and jobs, and suspends from the list", async () => {
  const page = adminPage;
  await page.goto("/admin?tab=jobs");
  await page.getByLabel("Search by title or owner").fill(job.title);
  await expect(page.getByRole("row", { name: job.title })).toContainText(
    "Listed"
  );

  await page.getByRole("tab", { name: "members" }).click();
  await page.getByLabel("Search by name, username or email").fill(boss.email);
  const member = page.getByRole("row", { name: "Citra Chief" });
  await expect(member).toContainText(boss.email);
  await act(page, member.getByRole("button", { name: "Suspend Account" }));
  await expect(member).toContainText("Suspended");
});

test("takes an appeal from someone who cannot sign in", async ({ browser }) => {
  // The email is not sent in tests, so the link's secret is replaced
  const token = randomBytes(32).toString("base64url");
  await pool.query(
    "update appeal set token_hash = $2 where user_id = $1 and decided_at is null",
    [await idOf(boss.email), createHash("sha256").update(token).digest("hex")]
  );

  const guest = await newPage(browser, pageErrors);
  await guest.setViewportSize({ width: 390, height: 844 });
  expect((await guest.goto(`/appeal/${token}x`))!.status()).toBe(404);
  await guest.goto(`/appeal/${token}`);
  await guest.waitForLoadState("networkidle");
  await expect(guest.getByText("Checked by a moderator")).toBeVisible();
  await expectNoSidewaysScroll(guest);
  await guest.getByRole("button", { name: "Send Appeal" }).click();
  await expect(guest.getByRole("alert").first()).toContainText("at least 20");
  await guest
    .getByLabel("Why should it be lifted?")
    .fill("I believe this was a mistake, please look again.");
  await guest.getByRole("button", { name: "Send Appeal" }).click();
  await expect(guest.getByRole("status")).toContainText("was sent");
  await guest.reload();
  await expect(guest.getByRole("status")).toContainText("was sent");

  const page = adminPage;
  await page.setViewportSize({ width: 390, height: 844 });
  const { rows } = await pool.query(
    "select id from appeal where user_id = $1",
    [await idOf(boss.email)]
  );
  // As the moderator's notification leads there: already open
  await page.goto(`/admin?tab=appeals&appeal=${rows[0].id}`);
  const appeal = page.getByRole("rowgroup", { name: "Appeal by Citra Chief" });
  await expect(appeal).toContainText("this was a mistake");
  await page.waitForLoadState("networkidle");
  const line = appeal.getByRole("button", { name: "Citra Chief" });
  await line.click();
  await expect(appeal).not.toContainText("this was a mistake");
  await line.click();
  await expect(line).toHaveAttribute("aria-expanded", "true");
  await expectNoSidewaysScroll(page);
  await act(page, appeal.getByRole("button", { name: "Lift Suspension" }));
  await expect(appeal).toBeHidden();
  for (const tab of ["members", "jobs", "reports", "log"]) {
    await page.getByRole("tab", { name: tab }).click();
    await page.waitForLoadState("networkidle");
    await expectNoSidewaysScroll(page);
  }

  await guest.reload();
  await expect(guest.getByRole("status")).toContainText("been lifted");
  await resetRateLimits(pool);
  await login(guest, boss);
  await guest.context().close();
});

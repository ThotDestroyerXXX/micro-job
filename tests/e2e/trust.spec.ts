import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import { createTestPool, removeTestData, resetRateLimits } from "../support/db";
import { login, makeUser, newPage, PASSWORD, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const employer = makeUser("host", stamp);
const worker = makeUser("help", stamp);
const moderator = makeUser("mod", stamp);
const job = { id: `e2e-talk-${stamp}`, title: `E2E talk ${stamp}` };
const pageErrors: string[] = [];

let pool: Pool;
let employerPage: Page;
let workerPage: Page;
let adminPage: Page;
let applicationId: string;

test.beforeAll(async ({ browser }) => {
  pool = createTestPool();
  await removeTestData(pool, "e2e");
  await resetRateLimits(pool);
  employerPage = await newPage(browser, pageErrors);
  workerPage = await newPage(browser, pageErrors);
  adminPage = await newPage(browser, pageErrors);
});

test.afterAll(async () => {
  for (const page of [employerPage, workerPage, adminPage]) {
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

async function say(page: Page, text: string) {
  await page.getByLabel("Your message").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("log").getByText(text)).toBeVisible();
}

async function report(page: Page, text: string) {
  await dialog(page).getByLabel("Reason").click();
  await page.getByRole("option", { name: "Spam or scam" }).click();
  await dialog(page).getByLabel("What happened?").fill(text);
  await dialog(page).getByRole("button", { name: "Send Report" }).click();
  await expect(dialog(page)).toBeHidden();
}

/** Opens the open report of one kind about someone. */
async function openReport(page: Page, kind: string, about: string) {
  const found = page
    .getByRole("rowgroup", { name: `${kind} report` })
    .filter({ hasText: about });
  await found.getByRole("button", { name: /report$/ }).click();
  return found;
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

test("lets the two sides talk once an application is sent", async () => {
  for (const [page, person, name] of [
    [employerPage, employer, "Hana Host"],
    [workerPage, worker, "Hugo Helper"],
    [adminPage, moderator, "Mira Moderator"],
  ] as const) {
    await register(page, pool, person);
    await pool.query('update "user" set name = $2 where email = $1', [
      person.email,
      name,
    ]);
  }
  await pool.query("update \"user\" set role = 'admin' where email = $1", [
    moderator.email,
  ]);
  await pool.query(
    `insert into job (id, user_id, title, short_description, description, location_type, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     select $2, id, $3, 'Talk about it', 'Work used by a browser test.', 'remote', 40, 'Fixed Price', '[]', current_date + 1, current_date + 2, 1, true, true, current_date + 30, now()
       from "user" where email = $1`,
    [employer.email, job.id, job.title]
  );

  const page = workerPage;
  await page.goto(`/job/${job.id}`);
  await page.getByRole("button", { name: "Apply Now" }).click();
  await page
    .getByPlaceholder(/Tell the employer why/)
    .fill("I have done this kind of work many times before.");
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(
    page.getByText("Job application submitted successfully")
  ).toBeVisible();

  await page.goto(`/job/${job.id}`);
  await page.getByRole("link", { name: "Message", exact: true }).click();
  await page.waitForURL("**/messages/**");
  applicationId = new URL(page.url()).pathname.split("/").pop()!;
  await say(page, "Hello, is the work still available?");

  const host = employerPage;
  await host.goto("/dashboard");
  await host.getByRole("link", { name: "Messages, 1 unread" }).click();
  await host.getByRole("link", { name: /Hugo Helper/ }).click();
  await host.waitForURL(`**/messages/${applicationId}`);
  await expect(
    host.getByRole("link", { name: "Messages", exact: true })
  ).toBeVisible();
  await say(host, "Yes, it is. When can you start?");

  // The open conversation picks up the answer by itself
  await expect(
    page.getByRole("log").getByText("When can you start?")
  ).toBeVisible();
});

test("shares contact details only after acceptance", async () => {
  const host = employerPage;
  await host.goto("/profile/settings");
  await host.waitForLoadState("networkidle");
  await host.getByRole("button", { name: "Edit phone number" }).click();
  await host.getByLabel("Phone number (optional)").fill("0811 111");
  await host.getByRole("button", { name: "Save", exact: true }).click();
  await expect(host.getByText(/^Start with .* country code/)).toBeVisible();
  await host.getByLabel("Phone number (optional)").fill("+62 811-1111-111");
  await host.getByRole("button", { name: "Save", exact: true }).click();
  await expect(host.getByText("Phone number saved")).toBeVisible();
  await expect(host.getByRole("region", { name: "Contact" })).toContainText(
    "+628111111111"
  );

  const page = workerPage;
  await page.goto("/applications");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Details" }).click();
  await expect(
    page.getByRole("link", { name: "Message", exact: true })
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Call" })).toHaveCount(0);

  await host.goto(`/job/manage-applications/${job.id}`);
  await host.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(
    host.getByText(/Application status updated successfully/)
  ).toBeVisible();

  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Details" }).click();
  await expect(page.getByRole("link", { name: "Call" })).toHaveAttribute(
    "href",
    "tel:+628111111111"
  );
  await expect(page.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
    "href",
    "https://wa.me/628111111111"
  );
  await expect(page.getByRole("link", { name: "Email" })).toHaveAttribute(
    "href",
    `mailto:${employer.email}`
  );
});

test("shows a member's public profile without contact details", async () => {
  const page = workerPage;
  await page.goto(`/job/${job.id}`);
  await page.getByRole("link", { name: "View Profile" }).click();
  await page.waitForURL("**/users/**");
  await expect(page.getByRole("heading", { name: "Hana Host" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Reviews" })).toBeVisible();
  const html = await page.content();
  expect(html).not.toContain(employer.email);
  expect(html).not.toContain("628111111111");
});

test("takes reports about a job and a message", async () => {
  const page = workerPage;
  await page.goto(`/job/${job.id}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Report this job" }).click();
  await report(page, "This job looks like a trick to me.");
  await expect(page.getByText(/A moderator will look/)).toBeVisible();

  await page.goto(`/messages/${applicationId}`);
  await page.getByRole("button", { name: "Report message" }).click();
  await report(page, "This message made me uncomfortable.");

  const result = await pool.query(
    'select target_type from report r join "user" u on u.id = r.reporter_id where u.email = $1 order by target_type',
    [worker.email]
  );
  expect(result.rows.map((row) => row.target_type)).toEqual(["job", "message"]);
});

test("keeps the moderation page from everyone else", async () => {
  const response = await workerPage.goto("/admin");
  expect(response!.status()).toBe(404);
  const direct = await workerPage.request.post("/api/auth/admin/ban-user", {
    data: { userId: await idOf(employer.email) },
  });
  expect(direct.status()).toBe(404);
});

test("lets a moderator hide and restore a reported job", async ({
  browser,
}) => {
  const page = adminPage;
  await page.goto("/admin");
  await page.waitForLoadState("networkidle");
  const reported = await openReport(page, "job", "Hana Host");
  await expect(reported).toContainText(job.title);
  await act(page, reported.getByRole("button", { name: "Hide Job" }));

  const guest = await newPage(browser, pageErrors);
  expect((await guest.goto(`/job/${job.id}`))!.status()).toBe(404);
  await employerPage.goto(`/job/${job.id}`);
  await expect(employerPage.getByRole("note")).toContainText(
    "Checked by a moderator"
  );

  await page.getByRole("tab", { name: "jobs" }).click();
  await page.getByLabel("Show", { exact: true }).click();
  await page.getByRole("option", { name: "Hidden" }).click();
  const hidden = page.getByRole("row").filter({ hasText: job.title });
  await act(page, hidden.getByRole("button", { name: "Restore Job" }));
  expect((await guest.goto(`/job/${job.id}`))!.status()).toBe(200);
  await guest.context().close();
});

test("suspends an account from a message report, and lifts it", async ({
  browser,
}) => {
  const page = adminPage;
  await page.goto("/admin");
  await page.waitForLoadState("networkidle");
  const reported = await openReport(page, "message", "Hana Host");
  await expect(reported).toContainText("uncomfortable");
  await expect(reported).toContainText("When can you start?");
  await act(page, reported.getByRole("button", { name: "Suspend Account" }));

  // Signed out at once, and kept out
  await employerPage.goto("/dashboard");
  await employerPage.waitForURL("**/login");
  await resetRateLimits(pool);
  const again = await newPage(browser, pageErrors);
  await again.goto("/login");
  await again.getByLabel("Username").fill(employer.username);
  await again.getByLabel("Password").fill(PASSWORD);
  await again.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(again.getByText(/suspended/).first()).toBeVisible();

  await workerPage.goto(`/messages/${applicationId}`);
  await expect(workerPage.getByRole("note")).toContainText("suspended");
  await workerPage.goto("/applications");
  await expect(workerPage.getByText(/A moderator cancelled/)).toBeVisible();

  await page.getByRole("tab", { name: "members" }).click();
  await page
    .getByLabel("Search by name, username or email")
    .fill(employer.email);
  const member = page.getByRole("row").filter({ hasText: employer.email });
  await act(page, member.getByRole("button", { name: "Lift Suspension" }));
  await resetRateLimits(pool);
  await again.reload();
  await login(again, employer);
  await again.context().close();

  await page.getByRole("tab", { name: "Log" }).click();
  await expect(page.getByText("ban user").first()).toBeVisible();
});

test("changes a password, and resets a forgotten one", async ({ browser }) => {
  const changed = "Changed-password-456";
  const page = workerPage;
  await page.goto("/profile/settings");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Change password" }).click();
  await page.getByLabel("Current password").fill("not-my-password");
  await page.getByLabel("New password", { exact: true }).fill(changed);
  await page.getByLabel("Confirm new password").fill(changed);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/invalid password/i)).toBeVisible();
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Password changed")).toBeVisible();

  await resetRateLimits(pool);
  const fresh = await newPage(browser, pageErrors);
  await fresh.goto("/login");
  await fresh.getByRole("link", { name: "Forgot password?" }).click();
  await fresh.waitForURL("**/forgot-password");
  await fresh.waitForLoadState("networkidle");
  await fresh.getByLabel("Email").fill(worker.email);
  await fresh.getByRole("button", { name: "Email me a code" }).click();
  await expect(fresh.getByLabel("Code from the email")).toBeVisible();

  const stored = await pool.query<{ value: string }>(
    "select value from verification where identifier = $1",
    [`forget-password-otp-${worker.email}`]
  );
  const reset = "Reset-password-789";
  await fresh
    .getByLabel("Code from the email")
    .fill(stored.rows[0].value.split(":")[0]);
  await fresh.getByLabel("New password", { exact: true }).fill(reset);
  await fresh.getByLabel("Confirm new password").fill(reset);
  await fresh.getByRole("button", { name: "Set new password" }).click();
  await fresh.waitForURL("**/login");

  await fresh.getByLabel("Username").fill(worker.username);
  await fresh.getByLabel("Password").fill(reset);
  await fresh.getByRole("button", { name: "Log in", exact: true }).click();
  await fresh.waitForURL((url) => url.pathname === "/");
  // The session that was open with the old password has ended
  await page.goto("/dashboard");
  await page.waitForURL("**/login");
  await fresh.context().close();
  await pool.query("delete from verification where identifier like $1", [
    `%${worker.email}`,
  ]);
});

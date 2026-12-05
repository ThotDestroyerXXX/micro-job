import { expect, test, type Page } from "@playwright/test";
import type { Pool } from "pg";
import {
  createTestPool,
  removeTestData,
  resetRateLimits,
  testEmail,
} from "../support/db";
import { makeUser, newPage, PASSWORD, register } from "./helpers";

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const member = makeUser("legal", stamp);
const open = { id: `e2e-seo-${stamp}`, title: `E2E listed ${stamp}` };
const secret = { id: `e2e-hush-${stamp}`, title: `E2E private ${stamp}` };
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

async function expectNoSidewaysScroll() {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
  expect(overflow, `${page.url()} scrolls sideways`).toBeLessThanOrEqual(0);
}

const footer = () => page.getByRole("navigation", { name: "About" });
const meta = (selector: string) => page.locator(`head ${selector}`);
const unlisted = () => meta('meta[name="robots"][content*="noindex"]');

test("shows help, terms and privacy to anyone on a phone", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await footer().getByRole("link", { name: "Help" }).click();
  await page.waitForURL("**/help");
  await expect(page).toHaveTitle("Help | MicroJob");
  await page.getByText("Does the site pay me?").click();
  await expect(page.getByText("Members pay each other")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "help@example.test" })
  ).toHaveAttribute("href", "mailto:help@example.test");
  await expectNoSidewaysScroll();

  // The footer sits above the phone's navigation once scrolled to the end. The
  // opened answer may still be sliding down, which moves that end
  await expect
    .poll(async () => {
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight)
      );
      const bottom = (await footer().boundingBox())!;
      const tabs = (await page
        .getByRole("navigation", { name: "Main" })
        .boundingBox())!;
      return bottom.y + bottom.height - tabs.y;
    })
    .toBeLessThanOrEqual(0);

  for (const [path, heading] of [
    ["/terms", "Terms of Service"],
    ["/privacy", "Privacy Policy"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(meta('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `http://localhost:3000${path}`
    );
    await expect(unlisted()).toHaveCount(0);
    await expectNoSidewaysScroll();
  }
});

test("will not register anyone who has not agreed", async () => {
  await page.goto("/register");
  await page.waitForLoadState("networkidle");
  await expect(unlisted()).toHaveCount(1);
  await expect(footer()).toBeVisible();
  await page.getByLabel("First Name").fill("End");
  await page.getByLabel("Last Name").fill("Tester");
  await page.getByLabel("Email").fill(member.email);
  await page.getByLabel("Username").fill(member.username);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByText("agree to the terms to register")).toBeVisible();
  await expectNoSidewaysScroll();

  // Nor when the form is bypassed
  const direct = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: "http://localhost:3000" },
    data: {
      email: testEmail("e2e", `skip-${stamp}`),
      password: PASSWORD,
      name: "Skipper",
    },
  });
  expect(direct.status()).toBe(400);
});

test("asks members to agree again when the terms change", async () => {
  await register(page, pool, member);
  const stored = await pool.query(
    'select terms_version, terms_accepted_at from "user" where email = $1',
    [member.email]
  );
  expect(stored.rows[0].terms_accepted_at).not.toBeNull();

  const boss = `e2e-legalboss-${stamp}`;
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Legal Boss', $2, true, now(), now())`,
    [boss, `${boss}@example.com`]
  );
  for (const [job, visible] of [
    [open, true],
    [secret, false],
  ] as const) {
    await pool.query(
      `insert into job (id, user_id, title, short_description, location_type, area, pay_amount, pay_type, schedule, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
       values ($1, $2, $3, 'A job described for a test', 'on-site', 'Menteng, Jakarta', 30, 'Hourly', '[]', current_date + 1, current_date + 2, 1, $4, true, current_date + 30, now())`,
      [job.id, boss, job.title, visible]
    );
  }
  await pool.query(
    `update "user" set terms_version = '2000-01-01' where email = $1`,
    [member.email]
  );

  const banner = page.getByRole("region", { name: "Terms" });
  await page.goto(`/job/${open.id}`);
  await page.waitForLoadState("networkidle");
  await expect(banner).toBeVisible();
  await expectNoSidewaysScroll();
  await page.getByRole("button", { name: "Apply Now" }).click();
  await page
    .getByPlaceholder(/Tell the employer why/)
    .fill("I have done this kind of work many times before.");
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(page.getByText(/Agree to the updated terms/)).toBeVisible();
  await page.keyboard.press("Escape");

  await banner.getByRole("button", { name: "I Agree" }).click();
  await expect(banner).toBeHidden();
  await page.getByRole("button", { name: "Apply Now" }).click();
  await page
    .getByPlaceholder(/Tell the employer why/)
    .fill("I have done this kind of work many times before.");
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(
    page.getByText("Job application submitted successfully")
  ).toBeVisible();

  // An open conversation has no footer
  const application = await pool.query(
    "select id from job_application where job_id = $1",
    [open.id]
  );
  await page.goto(`/messages/${application.rows[0].id}`);
  await expect(page.getByLabel("Your message")).toBeVisible();
  await expect(footer()).toHaveCount(0);
  await page.goto("/dashboard");
  await expect(page).toHaveTitle("Dashboard | MicroJob");
  await expect(unlisted()).toHaveCount(1);
  await expect(footer()).toBeVisible();
});

test("describes public jobs to search engines, and no others", async ({
  playwright,
}) => {
  const guest = await playwright.request.newContext({
    baseURL: "http://localhost:3000",
  });
  await page.goto(`/job/${open.id}`);
  await expect(page).toHaveTitle(`${open.title} | MicroJob`);
  await expect(meta('meta[property="og:title"]')).toHaveAttribute(
    "content",
    open.title
  );
  await expect(unlisted()).toHaveCount(0);

  // The private one is open to the applicant only through other means
  const hidden = await guest.get(`/job/${secret.id}`);
  expect(hidden.status()).toBe(404);
  expect(await hidden.text()).not.toContain(secret.title);

  const picture = async (path: string) => {
    const response = await guest.get(path);
    expect(response.headers()["content-type"]).toBe("image/png");
    return response.body();
  };
  // The page points at its own picture, as a link preview would find it
  const image = new URL(
    (await meta('meta[property="og:image"]').getAttribute("content"))!
  );
  expect(image.pathname).toContain(`/job/${open.id}/opengraph-image`);
  const pictureOf = (id: string) =>
    picture(image.pathname.replace(open.id, id) + image.search);
  const listed = await pictureOf(open.id);
  const withheld = await pictureOf(secret.id);
  const unknown = await pictureOf("no-such-job");
  expect(withheld.equals(unknown)).toBe(true);
  expect(listed.equals(unknown)).toBe(false);
  expect((await picture("/opengraph-image")).length).toBeGreaterThan(1000);

  const rules = await (await guest.get("/robots.txt")).text();
  expect(rules).toContain("Disallow: /dashboard");
  expect(rules).toContain("Sitemap: http://localhost:3000/sitemap.xml");
  const map = await (await guest.get("/sitemap.xml")).text();
  expect(map).toContain(`/job/${open.id}`);
  expect(map).not.toContain(secret.id);
  await guest.dispose();
});

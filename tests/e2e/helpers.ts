import { createHash } from "node:crypto";
import {
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import type { Pool } from "pg";
import { latestEmailOtp, testEmail } from "../support/db";

export const PASSWORD = "E2e-password-123";

export interface TestUser {
  username: string;
  email: string;
}

export function makeUser(role: string, stamp: string): TestUser {
  return {
    username: `e2e${role}${stamp}`,
    email: testEmail("e2e", `${role}-${stamp}`),
  };
}

const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

/** Map tiles are never downloaded by tests. */
export const stubMapTiles = (context: BrowserContext) =>
  context.route(/tile\.openstreetmap\.org/, (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE })
  );

export const PHOTO = {
  name: "photo.png",
  mimeType: "image/png",
  buffer: BLANK_TILE,
};

/**
 * Answers for Cloudinary, using the secret of the server's test double. Anything
 * aimed at a real account is stopped.
 */
export async function stubCloudinary(context: BrowserContext) {
  await context.route(/api\.cloudinary\.com/, (route) => {
    const url = new URL(route.request().url());
    const publicId = url.searchParams.get("id");
    if (!url.pathname.includes("/fake-cloud/") || !publicId) {
      return route.abort();
    }
    const signature = createHash("sha1")
      .update(`public_id=${publicId}&version=1fake-secret`)
      .digest("hex");
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { public_id: publicId, version: 1, signature },
    });
  });
  await context.route(/res\.cloudinary\.com/, (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE })
  );
}

/** Types into an address box and chooses the suggestion. */
export async function pickPlace(
  page: Page,
  box: Locator,
  typed: string,
  suggestion: string | RegExp
) {
  await box.fill(typed);
  await page.getByRole("option", { name: suggestion }).click();
}

/** A page in its own browser context that records uncaught page errors. */
export async function newPage(
  browser: Browser,
  errors: string[]
): Promise<Page> {
  // Far ahead of UTC, where picked dates used to be saved a day early
  const context = await browser.newContext({ timezoneId: "Pacific/Auckland" });
  await stubMapTiles(context);
  await stubCloudinary(context);
  const page = await context.newPage();
  page.on("pageerror", (error) =>
    errors.push(`${page.url()}: ${error.message}`)
  );
  return page;
}

export async function register(page: Page, pool: Pool, user: TestUser) {
  await page.goto("/register");
  await page.getByLabel("First Name").fill("End");
  await page.getByLabel("Last Name").fill("Tester");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Username").fill(user.username);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm Password").fill(PASSWORD);
  await page.getByRole("checkbox", { name: /18 or older/ }).check();
  await page.getByRole("button", { name: "Register" }).click();
  await page.waitForURL("**/otp-verification");

  const input = page.locator("input[data-input-otp]");
  await input.waitFor();
  // The code is created during sign-up
  await expect
    .poll(() => latestEmailOtp(pool, user.email).catch(() => null))
    .not.toBeNull();
  const code = await latestEmailOtp(pool, user.email);
  // Opening the page again must not send another code
  await page.reload({ waitUntil: "networkidle" });
  expect(await latestEmailOtp(pool, user.email)).toBe(code);
  await input.fill(code);
  await page.getByRole("button", { name: "Verify OTP" }).click();
  await page.waitForURL((url) => url.pathname === "/");
}

export async function login(page: Page, user: TestUser) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(user.username);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).last().click();
  await page.waitForURL((url) => url.pathname === "/");
}

/** Picks the 15th of next month in the currently open calendar popover. */
export async function pickNextMonth15(page: Page, label: string) {
  await page.getByLabel(label).click();
  await page.getByRole("button", { name: /next month/i }).click();
  await page
    .getByRole("gridcell")
    .getByRole("button")
    .filter({ hasText: /^15$/ })
    .click();
  await page.keyboard.press("Escape");
}

/** The step a job being posted is on. */
export const currentStep = (page: Page) => page.locator('[aria-current="step"]');

/** Presses Next, and waits for the step it should lead to. */
export async function nextStep(page: Page, title: string) {
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(currentStep(page)).toContainText(title);
}

/** Fills the first step of posting a job and moves past it and the skills. */
export async function fillJobBasics(page: Page, title: string) {
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Job title").fill(title);
  await page.getByLabel("Short description").fill("A short test description");
  await page
    .getByLabel("Description", { exact: true })
    .fill("A longer test description of the work to be done.");
  await nextStep(page, "Skills");
  await nextStep(page, "When and where");
}

import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { auth } from "@/lib/auth";
import { exportAccount } from "@/modules/account/server/export";
import { findListedJob } from "@/modules/job/server/seo";
import {
  AGREE_FIRST,
  MUST_AGREE,
  TERMS_VERSION,
} from "@/modules/legal/config/legal";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

vi.mock("@/lib/send-email", () => ({ sendEmail: vi.fn() }));
// Outside a request there is nothing to wait for
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ set: () => {}, get: () => undefined }),
}));

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string, termsAccepted?: boolean) =>
  createCaller({
    userId,
    userRole: "user",
    isBanned: false,
    emailVerified: true,
    termsAccepted,
  });

const password = "Itest-password-123";
const coverLetter = "I have done this kind of work many times.";
const origin = () => new URL(process.env.BETTER_AUTH_URL!).origin;

let pool: Pool;

async function person(banned = false) {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, banned, created_at, updated_at)
     values ($1, 'Legal Tester', $2, true, $3, now(), now())`,
    [id, testEmail("itest", id), banned]
  );
  return id;
}

async function addJob(owner: string, changes: Record<string, unknown> = {}) {
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, short_description, location_type, area, pay_amount, pay_type, workers_needed,
                      start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, 'A short summary', 'on-site', 'Menteng, Jakarta', 40, 'Hourly', 1,
             current_date, current_date + 1, true, true, current_date + 30, now())`,
    [id, owner, `Listed ${id}`]
  );
  const entries = Object.entries(changes);
  for (const [column, value] of entries) {
    await pool.query(`update job set ${column} = $2 where id = $1`, [
      id,
      value,
    ]);
  }
  return id;
}

const one = async (sql: string, ...values: unknown[]) =>
  (await pool.query(sql, values)).rows[0];

/** The sign-up address, asked the way a browser or a script would. */
const post = (path: string, body: object, cookie = "") =>
  auth.handler(
    new Request(`${origin()}/api/auth/${path}`, {
      method: "POST",
      headers: { origin: origin(), cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  );

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.query("delete from api_usage where key like 'report:%'");
  await pool.end();
});

describe("signing up", () => {
  const account = () => ({
    email: testEmail("itest", randomUUID()),
    password,
    name: "New Member",
  });

  it("needs agreement to the terms in force, even when called directly", async () => {
    for (const extra of [{}, { termsVersion: "2000-01-01" }]) {
      const body = { ...account(), ...extra };
      const response = await post("sign-up/email", body);
      expect(response.status).toBe(400);
      expect((await response.json()).message).toBe(MUST_AGREE);
      expect(
        await one('select 1 from "user" where email = $1', body.email)
      ).toBeUndefined();
    }
  });

  it("records what was agreed and when, by the server's clock", async () => {
    const body = { ...account(), termsVersion: TERMS_VERSION };
    // The time cannot be chosen by whoever signs up
    const forged = await post("sign-up/email", {
      ...body,
      termsAcceptedAt: "2000-01-01T00:00:00Z",
    });
    expect(forged.status).toBe(400);

    const response = await post("sign-up/email", body);
    expect(response.status).toBe(200);
    const stored = await one(
      'select terms_version, terms_accepted_at from "user" where email = $1',
      body.email
    );
    expect(stored.terms_version).toBe(TERMS_VERSION);
    expect(
      Math.abs(Date.now() - stored.terms_accepted_at.getTime())
    ).toBeLessThan(24 * 60 * 60 * 1000);

    // Nor changed afterwards, except through our own button
    const cookie = response.headers
      .getSetCookie()
      .map((line) => line.split(";")[0])
      .join("; ");
    for (const data of [
      { termsVersion: "2000-01-01" },
      { termsAcceptedAt: "2000-01-01T00:00:00Z" },
    ]) {
      expect((await post("update-user", data, cookie)).status).toBe(400);
    }
  });
});

describe("members who have not agreed to the current terms", () => {
  it("cannot post, apply or message until they do, but may report", async () => {
    const [me, other] = [await person(), await person()];
    const theirs = await addJob(other);
    const mine = await addJob(me);
    await callerFor(other).job.applyToJob({ jobId: mine, coverLetter });
    const [{ id: applicationId }] = (
      await pool.query("select id from job_application where job_id = $1", [
        mine,
      ])
    ).rows;

    const waiting = callerFor(me, false);
    const refused = { code: "FORBIDDEN", message: AGREE_FIRST };
    for (const attempt of [
      () => waiting.job.applyToJob({ jobId: theirs, coverLetter }),
      () => waiting.chat.send({ applicationId, body: "Hello" }),
      () =>
        waiting.application.review({
          applicationId,
          rating: 5,
          text: "A good person to work with",
        }),
    ]) {
      await expect(attempt()).rejects.toMatchObject(refused);
    }
    // Reading, and reporting something harmful, never wait
    await waiting.application.mine();
    await waiting.report.create({
      targetType: "job",
      targetId: theirs,
      reason: "Spam or scam",
      details: "This one asks for money first",
    });

    await expect(
      waiting.account.acceptTerms({ version: "2000-01-01" as never })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await waiting.account.acceptTerms({ version: TERMS_VERSION });
    expect(
      await one('select terms_version from "user" where id = $1', me)
    ).toEqual({ terms_version: TERMS_VERSION });
    await callerFor(me, true).job.applyToJob({ jobId: theirs, coverLetter });
    const copy = await exportAccount(me);
    expect(copy.profile.termsVersion).toBe(TERMS_VERSION);
  });
});

describe("what search engines are told", () => {
  it("lists open public jobs and nothing else", async () => {
    const [owner, suspended] = [await person(), await person(true)];
    const shown = await addJob(owner);
    const hidden = {
      private: await addJob(owner, { is_visible: false }),
      closed: await addJob(owner, { is_active: false }),
      expired: await addJob(owner, { expires_at: "2000-01-01" }),
      moderated: await addJob(owner, { hidden_at: new Date() }),
      deleted: await addJob(owner, { deleted_at: new Date() }),
      suspended: await addJob(suspended),
      full: await addJob(owner),
    };
    await pool.query(
      `insert into job_application (id, job_id, user_id, status, accepted_at)
       values ($1, $2, $3, 'accepted', now())`,
      [randomUUID(), hidden.full, await person()]
    );

    const map = JSON.stringify(await sitemap());
    expect(map).toContain(`/job/${shown}`);
    for (const path of ["/help", "/terms", "/privacy"]) {
      expect(map).toContain(`${origin()}${path}`);
    }
    expect(await findListedJob(shown)).toEqual({
      title: `Listed ${shown}`,
      summary: "A short summary",
      area: "Menteng, Jakarta",
      pay: "$ 40.00 per hour",
    });
    for (const [why, id] of Object.entries(hidden)) {
      expect(map, why).not.toContain(id);
      expect(await findListedJob(id), why).toBeNull();
    }

    const rules = await robots();
    expect(rules.sitemap).toBe(`${origin()}/sitemap.xml`);
    expect(JSON.stringify(rules.rules)).toContain("/dashboard");
  });
});

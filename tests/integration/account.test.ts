import { randomUUID } from "node:crypto";
import type { ReactElement } from "react";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { auth } from "@/lib/auth";
import { sendEmail } from "@/lib/send-email";
import { exportAccount } from "@/modules/account/server/export";
import { fakeDestroyed } from "@/modules/photo/server/cloudinary";
import { isDeletedAccount } from "@/modules/user/server/profile";
import { TERMS_VERSION } from "@/modules/legal/config/legal";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import {
  createTestPool,
  removeTestData,
  removeUsers,
  testEmail,
} from "../support/db";

/** The cookie of whoever is making the request. */
const request = vi.hoisted(() => ({ cookie: "" }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: request.cookie }),
  cookies: async () => ({ set: () => {}, get: () => undefined }),
}));
vi.mock("@/lib/send-email", () => ({ sendEmail: vi.fn() }));

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string | null, role = "user") =>
  createCaller({
    userId,
    userRole: userId ? role : null,
    isBanned: false,
    emailVerified: !!userId,
  });

const password = "Itest-password-123";
const coverLetter = "I have done this kind of work many times.";
const badRequest = { code: "BAD_REQUEST" };
const conflict = { code: "CONFLICT" };
const notFound = { code: "NOT_FOUND" };

let pool: Pool;
const made: string[] = [];

const signIn = (email: string) =>
  auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  });

/** A real account with a password, and what it takes to act as it. */
async function member(name = "Account Tester", email?: string) {
  const address = email ?? testEmail("itest", randomUUID());
  const { user } = await auth.api.signUpEmail({
    body: { email: address, password, name, termsVersion: TERMS_VERSION },
  });
  made.push(user.id);
  await pool.query(
    'update "user" set email_verified = true, phone_number = $2 where id = $1',
    [user.id, `+62${user.id.slice(0, 10)}`]
  );
  const { headers } = await signIn(address);
  const cookie = headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ");
  return {
    id: user.id,
    email: address,
    /** Calls made after this carry this person's session */
    as() {
      request.cookie = cookie;
      return callerFor(user.id);
    },
    cookie,
  };
}
type Member = Awaited<ReturnType<typeof member>>;

async function addJob(owner: string, title: string) {
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, location_type, area, address, latitude, longitude, pay_amount, pay_type,
                      workers_needed, start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, 'on-site', 'Some District', $4, -6.2, 106.8, 50, 'Fixed Price', 3,
             current_date - 1, current_date + 1, true, true, current_date + 30, now())`,
    [id, owner, title, `${title} secret street`]
  );
  return id;
}

const one = async (sql: string, ...values: unknown[]) =>
  (await pool.query(sql, values)).rows[0];

async function apply(jobId: string, worker: Member) {
  await worker.as().job.applyToJob({ jobId, coverLetter });
  const found = await one(
    "select id from job_application where job_id = $1 and user_id = $2",
    jobId,
    worker.id
  );
  return found.id as string;
}

async function accept(owner: Member, applicationId: string) {
  await owner.as().job.updateApplicationStatus({
    applicationId,
    newStatus: "accepted",
  });
}

async function finish(owner: Member, worker: Member, applicationId: string) {
  await worker.as().application.requestCompletion({ applicationId });
  await owner.as().application.confirmCompletion({ applicationId });
}

const status = async (applicationId: string) =>
  (await one("select status from job_application where id = $1", applicationId))
    .status;

const typesFor = async (userId: string) =>
  (await callerFor(userId).notification.list()).items.map((item) => item.type);

/** The emails sent to an address, once the ones under way have gone. */
async function emailsTo(address: string) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return vi
    .mocked(sendEmail)
    .mock.calls.map(([call]) => call)
    .filter((call) => call.to === address)
    .map((call) => ({
      subject: call.subject,
      ...(call.text as ReactElement<{ body?: string }>).props,
    }));
}

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
});

afterAll(async () => {
  await removeUsers(pool, made);
  await removeTestData(pool, "itest");
  await pool.query(
    "delete from api_usage where key like 'password:%' or key like 'email-change:%'"
  );
  await pool.end();
});

describe("deleting an account", () => {
  it("needs the right password, and is not for administrators", async () => {
    const person = await member();
    await expect(
      person.as().account.delete({ password: "Not-the-password-1" })
    ).rejects.toMatchObject(badRequest);
    await pool.query(`update "user" set role = 'admin' where id = $1`, [
      person.id,
    ]);
    await expect(
      person.as().account.delete({ password })
    ).rejects.toMatchObject(conflict);
    expect(await isDeletedAccount(person.id)).toBe(false);
  });

  it("waits for accepted work to end, on either side", async () => {
    const [employer, worker] = [await member(), await member()];
    const jobId = await addJob(employer.id, "Unfinished business");
    await accept(employer, await apply(jobId, worker));
    for (const person of [employer, worker]) {
      expect(await person.as().account.deletionBlockers()).toMatchObject([
        { title: "Unfinished business", asEmployer: person === employer },
      ]);
      await expect(
        person.as().account.delete({ password })
      ).rejects.toMatchObject({
        ...conflict,
        message: expect.stringContaining("Unfinished business"),
      });
      expect(await isDeletedAccount(person.id)).toBe(false);
    }
  });

  it("removes the person and keeps what others share with them", async () => {
    const [leaver, boss, helper, hopeful, chatter] = [
      await member("Lena Leaver"),
      await member("Boris Boss"),
      await member(),
      await member(),
      await member(),
    ];

    // Finished work for someone else, with a message and both reviews
    const done = await addJob(boss.id, "Finished for Boris");
    const mine = await apply(done, leaver);
    await accept(boss, mine);
    await leaver.as().chat.send({ applicationId: mine, body: "On my way" });
    await finish(boss, leaver, mine);
    for (const person of [leaver, boss]) {
      await person.as().application.review({
        applicationId: mine,
        rating: 4,
        text: `Review by ${person.id}`,
      });
    }
    // Still waiting for an answer from someone else
    const waiting = await apply(await addJob(boss.id, "Not decided"), leaver);

    // Their own jobs: one with finished work, one only applied to, one talked about
    const worked = await addJob(leaver.id, "Leaver job worked");
    const theirs = await apply(worked, helper);
    await accept(leaver, theirs);
    await finish(leaver, helper, theirs);
    const fresh = await addJob(leaver.id, "Leaver job fresh");
    const pending = await apply(fresh, hopeful);
    const talked = await addJob(leaver.id, "Leaver job talked");
    const asked = await apply(talked, chatter);
    await chatter.as().chat.send({ applicationId: asked, body: "A question" });

    const photo = `microjob/dev/${leaver.id}/job-${randomUUID()}`;
    await pool.query(
      `insert into job_image (id, job_id, public_id, url, position, created_at)
       values ($1, $2, $3, 'https://res.cloudinary.com/fake-cloud/image/upload/v1/x', 0, now())`,
      [randomUUID(), worked, photo]
    );
    await leaver.as().profile.updateUserAvailability({
      dayOfWeek: "Monday",
      isBusy: false,
    });
    await leaver.as().job.toogleSaveJob({ jobId: done });

    await leaver.as().account.delete({ password });

    expect(
      await one('select * from "user" where id = $1', leaver.id)
    ).toMatchObject({
      name: "Deleted member",
      email: `deleted-${leaver.id}@deleted.invalid`,
      email_verified: false,
      username: null,
      phone_number: null,
      skills: null,
    });
    for (const table of [
      "session",
      "account",
      "user_availability",
      "job_favorite",
      "notification",
    ]) {
      const rows = await pool.query(
        `select 1 from ${table} where user_id = $1`,
        [leaver.id]
      );
      expect(rows.rowCount, table).toBe(0);
    }
    await expect(signIn(leaver.email)).rejects.toThrow();

    const jobRow = (id: string) => one("select * from job where id = $1", id);
    for (const id of [worked, talked]) {
      expect(await jobRow(id)).toMatchObject({
        deleted_at: null,
        is_active: false,
        is_visible: false,
        address: null,
        latitude: null,
      });
    }
    expect((await jobRow(fresh)).deleted_at).not.toBeNull();
    expect(await status(pending)).toBe("rejected");
    expect(await status(asked)).toBe("rejected");
    expect(await status(waiting)).toBe("withdrawn");
    expect(await typesFor(hopeful.id)).toContain("application_rejected");
    expect(await typesFor(boss.id)).toContain("application_withdrawn");
    expect(fakeDestroyed).toContain(photo);

    // The other sides keep their history
    const earned = await helper.as().application.earnings();
    expect(earned.items.map((item) => item.applicationId)).toContain(theirs);
    const reputation = await boss.as().application.reputation();
    expect(reputation.employer.reviews).toBe(1);
    expect(reputation.reviews[0]).toMatchObject({
      author: "Deleted member",
      text: `Review by ${leaver.id}`,
    });
    const thread = await boss.as().chat.conversation({ applicationId: mine });
    expect(thread.messages.map((item) => item.body)).toEqual(["On my way"]);
    expect(thread.other.name).toBe("Deleted member");
    expect(thread.state).toMatchObject({ canWrite: false, deleted: true });
    expect(thread.contact).toBeNull();
    await expect(
      boss.as().chat.send({ applicationId: mine, body: "Hello?" })
    ).rejects.toMatchObject(conflict);

    await expect(
      boss.as().user.profile({ userId: leaver.id })
    ).rejects.toMatchObject(notFound);
    await expect(
      boss.as().report.create({
        targetType: "user",
        targetId: leaver.id,
        reason: "Spam or scam",
        details: "Reporting someone who left",
      })
    ).rejects.toMatchObject(notFound);
    const admins = createCaller({
      userId: boss.id,
      userRole: "admin",
      isBanned: false,
      emailVerified: true,
    }).admin;
    expect((await admins.members({ q: leaver.id })).items).toEqual([]);
    await expect(
      admins.banUser({ userId: leaver.id, note: "Too late" })
    ).rejects.toMatchObject(notFound);

    // The address is free again
    const again = await member("New Person", leaver.email);
    expect(again.id).not.toBe(leaver.id);
  });
});

describe("the old name after deletion", () => {
  it("leaves notifications and the moderators' log", async () => {
    const [leaver, boss, admin] = [
      await member("Nadia Oldname"),
      await member("Boris Boss"),
      await member(),
    ];
    const jobId = await addJob(boss.id, "Named in a notice");
    const applicationId = await apply(jobId, leaver);
    await leaver.as().chat.send({ applicationId, body: "Hello" });
    // A later rename must not leave the earlier name behind
    await pool.query('update "user" set name = $2 where id = $1', [
      leaver.id,
      "Nadia Newname",
    ]);
    await leaver.as().application.withdraw({ applicationId });
    const moderator = createCaller({
      userId: admin.id,
      userRole: "admin",
      isBanned: false,
      emailVerified: true,
    }).admin;
    await moderator.banUser({ userId: leaver.id, note: "Checking the log" });
    await moderator.unbanUser({ userId: leaver.id, note: "Checked" });

    const bodies = async () =>
      (await callerFor(boss.id).notification.list()).items.map(
        (item) => item.body
      );
    expect(await bodies()).toEqual(
      expect.arrayContaining([
        "Nadia Oldname applied to your job.",
        "Nadia Oldname wrote to you.",
        "Nadia Newname withdrew their application.",
      ])
    );

    // The suspension signed them out
    request.cookie = (await signIn(leaver.email)).headers
      .getSetCookie()
      .map((line) => line.split(";")[0])
      .join("; ");
    await callerFor(leaver.id).account.delete({ password });

    expect(await bodies()).toEqual(
      expect.arrayContaining([
        "Deleted member applied to your job.",
        "Deleted member wrote to you.",
        "Deleted member withdrew their application.",
      ])
    );
    expect(JSON.stringify(await bodies())).not.toContain("Nadia");
    const log = await pool.query<{ summary: string }>(
      "select summary from admin_action where target_id = $1",
      [leaver.id]
    );
    expect(log.rows.map((row) => row.summary)).toEqual([
      "Deleted member",
      "Deleted member",
    ]);
    const kept = await pool.query(
      "select 1 from notification where actor_id = $1 or actor_name like 'Nadia%'",
      [leaver.id]
    );
    expect(kept.rowCount).toBe(0);
  });
});

describe("changing the email address", () => {
  const codeFor = async (userId: string, address: string) =>
    (
      await one(
        "select value from verification where identifier = $1",
        `change-email-otp-${userId}:${address}`
      )
    ).value.split(":")[0] as string;

  it("needs the password and a code from the new address", async () => {
    const person = await member();
    const next = testEmail("itest", randomUUID());
    await expect(
      person.as().account.requestEmailChange({
        password: "Not-the-password-1",
        newEmail: next,
      })
    ).rejects.toMatchObject(badRequest);
    await expect(
      person.as().account.requestEmailChange({
        password,
        newEmail: person.email,
      })
    ).rejects.toMatchObject(badRequest);
    expect(await emailsTo(next)).toEqual([]);

    await person
      .as()
      .account.requestEmailChange({ password, newEmail: next.toUpperCase() });
    const code = await codeFor(person.id, next);
    expect((await emailsTo(next))[0].subject).toBe(
      "Confirm your new email address"
    );
    const wrong = code === "000000" ? "111111" : "000000";
    await expect(
      person.as().account.confirmEmailChange({ newEmail: next, code: wrong })
    ).rejects.toMatchObject({ message: "That code is not right." });

    await person.as().account.confirmEmailChange({ newEmail: next, code });
    expect(
      await one(
        'select email, email_verified from "user" where id = $1',
        person.id
      )
    ).toEqual({ email: next, email_verified: true });
    const [notice] = (await emailsTo(person.email)).filter((mail) =>
      mail.subject.includes("was changed")
    );
    expect(notice.body).not.toContain(next);
    await signIn(next);
    await expect(signIn(person.email)).rejects.toThrow();
  });

  it("does not tell whether an address is taken", async () => {
    const [person, other] = [await member(), await member()];
    const before = (await emailsTo(other.email)).length;
    const reply = await person
      .as()
      .account.requestEmailChange({ password, newEmail: other.email });
    expect(reply.message).toContain("If that address is free");
    expect(await emailsTo(other.email)).toHaveLength(before);
    await expect(
      person
        .as()
        .account.confirmEmailChange({ newEmail: other.email, code: "123456" })
    ).rejects.toMatchObject(badRequest);
  });

  it("cannot skip the password through the library's own addresses", async () => {
    const person = await member();
    const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
    for (const path of ["request-email-change", "change-email"]) {
      const response = await auth.handler(
        new Request(`${origin}/api/auth/email-otp/${path}`, {
          method: "POST",
          headers: {
            cookie: person.cookie,
            origin,
            "content-type": "application/json",
          },
          body: JSON.stringify({ newEmail: "x@example.com", otp: "123456" }),
        })
      );
      expect(response.status, path).toBe(404);
    }
  });
});

describe("downloading one's data", () => {
  it("holds one's own records and nothing private about others", async () => {
    const [person, other] = [
      await member("Dina Data"),
      await member("Otto Other"),
    ];
    const theirJob = await addJob(other.id, "Otto job");
    const applicationId = await apply(theirJob, person);
    await accept(other, applicationId);
    await person.as().chat.send({ applicationId, body: "From Dina" });
    await other.as().chat.send({ applicationId, body: "From Otto" });
    await finish(other, person, applicationId);
    // Only one side has written, so it must stay unread
    await other.as().application.review({
      applicationId,
      rating: 2,
      text: "Not to be read yet",
    });
    await addJob(person.id, "Dina job");

    const data = await exportAccount(person.id);
    const text = JSON.stringify(data);
    expect(data.profile.email).toBe(person.email);
    expect(data.jobs.map((job) => job.title)).toEqual(["Dina job"]);
    expect(text).toContain("Dina job secret street");
    expect(data.conversations[0].messages).toMatchObject([
      { from: "me", text: "From Dina" },
      { from: "Otto Other", text: "From Otto" },
    ]);
    expect(data.earnings).toHaveLength(1);
    expect(data.applications).toHaveLength(1);
    const phone = (
      await one('select phone_number from "user" where id = $1', other.id)
    ).phone_number;
    for (const secret of [
      other.email,
      phone,
      "Otto job secret street",
      "Not to be read yet",
    ]) {
      expect(text).not.toContain(secret);
    }
  });
});

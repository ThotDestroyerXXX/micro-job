import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { auth } from "@/lib/auth";
import { TERMS_VERSION } from "@/modules/legal/config/legal";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

vi.mock("@/lib/send-email", () => ({ sendEmail: vi.fn() }));

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string | null, role = "user") =>
  createCaller({
    userId,
    userRole: userId ? role : null,
    isBanned: false,
    emailVerified: !!userId,
  });

const coverLetter = "I have done this kind of work many times.";
const note = "Reported and checked";

let pool: Pool;
let admin: string;

async function person(name = "Trust Tester", phone: string | null = null) {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, phone_number, created_at, updated_at)
     values ($1, $2, $3, true, $4, now(), now())`,
    [id, name, testEmail("itest", id), phone]
  );
  return id;
}

async function addJob(owner: string, title = "Trust job", needed = 1) {
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, workers_needed,
                      start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, 'remote', 50, 'Fixed Price', $4, current_date - 1, current_date + 1, true, true, current_date + 30, now())`,
    [id, owner, title, needed]
  );
  return id;
}

const row = async (jobId: string, workerId: string) =>
  (
    await pool.query(
      "select * from job_application where job_id = $1 and user_id = $2",
      [jobId, workerId]
    )
  ).rows[0];

async function apply(jobId: string, workerId: string) {
  await callerFor(workerId).job.applyToJob({ jobId, coverLetter });
  return (await row(jobId, workerId)).id as string;
}

const accept = (owner: string, applicationId: string) =>
  callerFor(owner).job.updateApplicationStatus({
    applicationId,
    newStatus: "accepted",
  });

async function work() {
  const [owner, worker] = [
    await person("Olive Owner", "+628111111111"),
    await person("Wendy Worker", "+628222222222"),
  ];
  const jobId = await addJob(owner);
  const applicationId = await apply(jobId, worker);
  return { owner, worker, jobId, applicationId };
}

const typesFor = async (userId: string) =>
  (await callerFor(userId).notification.list()).items.map((item) => item.type);

const found = async (jobId: string, viewer: string | null = null) => {
  const result = await callerFor(viewer).job.getAll({ limit: 50 });
  return result.items.some((item) => item.job.id === jobId);
};

const moderator = () => callerFor(admin, "admin").admin;

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  admin = await person("Ada Admin");
  await pool.query(`update "user" set role = 'admin' where id = $1`, [admin]);
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.query("delete from admin_action where admin_id is null");
  await pool.query(
    "delete from api_usage where key like 'message:%' or key like 'report:%'"
  );
  await pool.end();
});

const notFound = { code: "NOT_FOUND" };
const conflict = { code: "CONFLICT" };
const forbidden = { code: "FORBIDDEN" };

describe("chat", () => {
  it("is for the two sides only", async () => {
    const { applicationId } = await work();
    const stranger = callerFor(await person()).chat;
    await expect(
      stranger.conversation({ applicationId })
    ).rejects.toMatchObject(notFound);
    await expect(
      stranger.send({ applicationId, body: "hello" })
    ).rejects.toMatchObject(notFound);
    expect(await stranger.conversations()).toEqual([]);
  });

  it("delivers messages, counts them and rings the bell once", async () => {
    const { owner, worker, applicationId } = await work();
    for (const body of ["First question", "And a second one"]) {
      await callerFor(worker).chat.send({ applicationId, body });
    }
    expect(await callerFor(owner).chat.unreadCount()).toBe(2);
    expect(await callerFor(worker).chat.unreadCount()).toBe(0);
    expect(
      (await typesFor(owner)).filter((type) => type === "message_received")
    ).toHaveLength(1);
    expect((await callerFor(owner).chat.conversations())[0]).toMatchObject({
      applicationId,
      preview: "And a second one",
      unread: 2,
      mine: false,
    });

    const opened = await callerFor(owner).chat.conversation({ applicationId });
    expect(opened.messages.map((item) => item.body)).toEqual([
      "First question",
      "And a second one",
    ]);
    expect(await callerFor(owner).chat.unreadCount()).toBe(0);
    const { items: bell } = await callerFor(owner).notification.list();
    expect(
      bell.find((item) => item.type === "message_received")?.readAt
    ).not.toBeNull();
    const seen = await callerFor(worker).chat.conversation({ applicationId });
    expect(seen.messages.every((item) => item.seen)).toBe(true);
  });

  it("needs a verified email to write", async () => {
    const { worker, applicationId } = await work();
    const unproven = createCaller({
      userId: worker,
      userRole: "user",
      isBanned: false,
      emailVerified: false,
    });
    await expect(
      unproven.chat.send({ applicationId, body: "hi" })
    ).rejects.toMatchObject(forbidden);
  });

  it("becomes read-only a week after rejection", async () => {
    const { owner, worker, applicationId } = await work();
    await callerFor(owner).job.updateApplicationStatus({
      applicationId,
      newStatus: "rejected",
    });
    await callerFor(worker).chat.send({ applicationId, body: "Why not?" });
    await pool.query(
      "update job_application set rejected_at = (now() at time zone 'utc') - interval '8 days' where id = $1",
      [applicationId]
    );
    await expect(
      callerFor(worker).chat.send({ applicationId, body: "Hello?" })
    ).rejects.toMatchObject(conflict);
    const thread = await callerFor(worker).chat.conversation({ applicationId });
    expect(thread.state.canWrite).toBe(false);
    expect(thread.messages).toHaveLength(1);
  });
});

describe("contact details", () => {
  const secrets = ["+628111111111", "+628222222222"];

  it("are shared only after acceptance, and only between the two", async () => {
    const { owner, worker, jobId, applicationId } = await work();
    const everything = async () => [
      await callerFor(worker).application.mine(),
      await callerFor(owner).job.getOwnJob({ jobId }),
      await callerFor(worker).chat.conversation({ applicationId }),
      await callerFor(worker).job.getOne({ jobId }),
      await callerFor(worker).user.profile({ userId: owner }),
    ];
    const text = JSON.stringify(await everything());
    for (const secret of [...secrets, "@example.com"]) {
      expect(text).not.toContain(secret);
    }

    await accept(owner, applicationId);
    const { items: mine } = await callerFor(worker).application.mine();
    expect(mine[0].contact).toEqual({
      email: testEmail("itest", owner),
      phone: secrets[0],
    });
    const applicants = await callerFor(owner).job.getOwnJob({ jobId });
    expect(applicants.applications[0].contact?.phone).toBe(secrets[1]);
    // The public profile never carries them
    const profile = await callerFor(worker).user.profile({ userId: owner });
    expect(JSON.stringify(profile)).not.toContain(secrets[0]);

    await callerFor(owner).application.cancel({
      applicationId,
      reason: "Plans have changed",
    });
    await pool.query(
      "update job_application set cancelled_at = (now() at time zone 'utc') - interval '8 days' where id = $1",
      [applicationId]
    );
    expect(
      (await callerFor(worker).application.mine()).items[0].contact
    ).toBeNull();
  });
});

describe("member profiles", () => {
  it("are for signed-in members", async () => {
    const member = await person();
    await expect(
      callerFor(null).user.profile({ userId: member })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    const jobId = await addJob(member);
    const profile = await callerFor(await person()).user.profile({
      userId: member,
    });
    expect(profile.openJobs.map((item) => item.job.id)).toEqual([jobId]);
    expect(profile.moderation).toBeNull();
    expect(Object.keys(profile.person)).not.toContain("email");
    // Someone else's save is not the viewer's, and no exact position is sent
    expect(profile.openJobs[0].isSaved).toBe(false);
    for (const secret of ["address", "latitude", "longitude"]) {
      expect(Object.keys(profile.openJobs[0].job)).not.toContain(secret);
    }
  });

  it("let a member change their own phone number, and only theirs", async () => {
    const [member, other] = [await person(), await person()];
    const saved = async (id: string) =>
      (await pool.query('select phone_number from "user" where id = $1', [id]))
        .rows[0].phone_number;

    await callerFor(member).profile.updatePhone({ phone: "+62 812-3456-7890" });
    expect(await saved(member)).toBe("+6281234567890");
    expect(await saved(other)).toBeNull();

    await expect(
      callerFor(member).profile.updatePhone({ phone: "0812 3456 7890" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      callerFor(null).profile.updatePhone({ phone: "" })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    await callerFor(member).profile.updatePhone({ phone: "" });
    expect(await saved(member)).toBeNull();
  });
});

describe("reports", () => {
  const report = (
    targetType: "job" | "user" | "message",
    targetId: string
  ) => ({
    targetType,
    targetId,
    reason: "Spam or scam" as const,
    details: "This looks very wrong to me",
  });

  it("are taken once, and never about yourself", async () => {
    const { owner, worker, jobId } = await work();
    const reporter = callerFor(worker).report;
    await reporter.create(report("job", jobId));
    await expect(reporter.create(report("job", jobId))).rejects.toMatchObject(
      conflict
    );
    await expect(
      callerFor(owner).report.create(report("job", jobId))
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("only reach messages of one's own conversations", async () => {
    const { owner, worker, applicationId } = await work();
    for (let index = 0; index < 25; index++) {
      await pool.query(
        `insert into message (id, application_id, sender_id, body, created_at)
         values ($1, $2, $3, $4, (now() at time zone 'utc') - make_interval(mins => $5))`,
        [
          `${applicationId}-${index}`,
          applicationId,
          worker,
          `line ${index}`,
          25 - index,
        ]
      );
    }
    const target = `${applicationId}-12`;
    await expect(
      callerFor(await person()).report.create(report("message", target))
    ).rejects.toMatchObject(notFound);
    await callerFor(owner).report.create(report("message", target));

    const open = (await moderator().reports({ status: "open" })).items.find(
      (item) => item.targetType === "message" && item.reported.id === worker
    )!;
    // Ten before, the message, ten after: no more of the conversation
    expect(open.messages.map((item) => item.body)).toEqual(
      Array.from({ length: 21 }, (_, index) => `line ${index + 2}`)
    );
    await moderator().closeReport({
      reportId: open.id,
      status: "dismissed",
      note,
    });
    const closed = (
      await moderator().reports({ status: "dismissed" })
    ).items.find((item) => item.id === open.id)!;
    expect(closed.messages.map((item) => item.body)).toEqual(["line 12"]);
  });
});

describe("moderation", () => {
  it("is closed to everyone else", async () => {
    const outsider = callerFor(await person()).admin;
    for (const attempt of [
      () => outsider.reports({ status: "open" }),
      () => outsider.moderation(),
      () => outsider.banUser({ userId: admin, note }),
      () => outsider.hideJob({ jobId: "x", note }),
    ]) {
      await expect(attempt()).rejects.toMatchObject(forbidden);
    }
  });

  it("hides a job and restores it, keeping its applications", async () => {
    const { owner, worker, jobId, applicationId } = await work();
    await moderator().hideJob({ jobId, note });
    const stranger = await person();
    expect(await found(jobId)).toBe(false);
    await expect(
      callerFor(stranger).job.getOne({ jobId })
    ).rejects.toMatchObject(notFound);
    await expect(apply(jobId, stranger)).rejects.toMatchObject(notFound);
    await expect(accept(owner, applicationId)).rejects.toMatchObject(conflict);
    expect((await row(jobId, worker)).status).toBe("applied");
    expect((await callerFor(owner).job.getOne({ jobId })).moderation).toEqual({
      reason: note,
    });
    expect((await callerFor(worker).job.getOne({ jobId })).moderation).toEqual({
      reason: null,
    });
    expect(await typesFor(owner)).toContain("job_hidden");

    await moderator().restoreJob({ jobId, note });
    expect(await found(jobId)).toBe(true);
    await accept(owner, applicationId);
  });

  it("suspends an account and closes what it was doing", async () => {
    const [bad, employer, fan, other] = [
      await person("Bad Actor"),
      await person(),
      await person(),
      await person(),
    ];
    const theirJob = await addJob(bad, "Dubious job", 2);
    const pendingOnTheirs = await apply(theirJob, fan);
    const acceptedOnTheirs = await apply(theirJob, other);
    await accept(bad, acceptedOnTheirs);
    // They are working for someone else, whose full job turned another away
    const elsewhere = await addJob(employer, "Honest job");
    const theirWork = await apply(elsewhere, bad);
    await apply(elsewhere, fan);
    await accept(employer, theirWork);
    const another = await addJob(employer, "Second honest job");
    await apply(another, bad);
    await pool.query(
      `insert into session (id, user_id, token, expires_at, created_at, updated_at)
       values ($1, $2, $1, now() + interval '1 day', now(), now())`,
      [randomUUID(), bad]
    );

    await expect(
      moderator().banUser({ userId: admin, note })
    ).rejects.toMatchObject(conflict);
    await moderator().banUser({ userId: bad, note });

    const sessions = await pool.query(
      "select 1 from session where user_id = $1",
      [bad]
    );
    expect(sessions.rowCount).toBe(0);
    expect(await found(theirJob)).toBe(false);
    expect((await row(theirJob, fan)).status).toBe("rejected");
    expect(await row(theirJob, other)).toMatchObject({
      status: "cancelled",
      cancelled_by: "platform",
    });
    expect((await row(another, bad)).status).toBe("rejected");
    expect((await row(elsewhere, bad)).status).toBe("cancelled");
    // The position opened again for the person who had been turned away
    expect((await row(elsewhere, fan)).status).toBe("applied");
    expect(await typesFor(employer)).toEqual(
      expect.arrayContaining(["application_cancelled", "application_closed"])
    );
    expect(await typesFor(other)).toContain("application_cancelled");

    // It counts on nobody's record
    const reputation = await callerFor(other).application.reputation();
    expect(reputation.worker.cancelled).toBe(0);
    expect(
      (await callerFor(employer).application.reputation()).employer.cancelled
    ).toBe(0);

    const thread = await callerFor(fan).chat.conversation({
      applicationId: pendingOnTheirs,
    });
    expect(thread.state).toMatchObject({ canWrite: false, suspended: true });
    await expect(
      callerFor(fan).user.profile({ userId: bad })
    ).rejects.toMatchObject(notFound);
    expect(
      (await callerFor(admin, "admin").user.profile({ userId: bad })).moderation
    ).toMatchObject({ banned: true });

    await moderator().unbanUser({ userId: bad, note });
    expect(await found(theirJob)).toBe(true);
    expect((await row(theirJob, fan)).status).toBe("rejected");

    const log = (await moderator().log()).items.map((entry) => entry.action);
    expect(log).toEqual(expect.arrayContaining(["ban_user", "unban_user"]));
  });

  it("removes a review for good", async () => {
    const { owner, worker, applicationId } = await work();
    await accept(owner, applicationId);
    await callerFor(worker).application.requestCompletion({ applicationId });
    await callerFor(owner).application.confirmCompletion({ applicationId });
    for (const [userId, rating] of [
      [owner, 1],
      [worker, 5],
    ] as const) {
      await callerFor(userId).application.review({
        applicationId,
        rating,
        text: "Something that was said",
      });
    }
    const rating = async () =>
      (await callerFor(worker).application.reputation()).worker;
    expect(await rating()).toMatchObject({ rating: 1, reviews: 1 });

    await moderator().removeReview({ applicationId, author: "employer", note });
    expect(await rating()).toMatchObject({ rating: null, reviews: 0 });
    const asWorker = (await callerFor(worker).application.mine()).items[0];
    expect(asWorker.engagement.reviews).toMatchObject({
      theirs: null,
      mine: { rating: 5 },
    });
    expect(await typesFor(owner)).toContain("review_removed");
    await expect(
      callerFor(owner).application.review({
        applicationId,
        rating: 5,
        text: "Trying to write it again",
      })
    ).rejects.toMatchObject(conflict);
    await expect(
      moderator().removeReview({ applicationId, author: "employer", note })
    ).rejects.toMatchObject(conflict);
  });
});

describe("accounts", () => {
  const password = "Itest-password-123";
  const signUp = async () => {
    const email = testEmail("itest", randomUUID());
    const { user } = await auth.api.signUpEmail({
      body: {
        email,
        password,
        name: "Reset Tester",
        termsVersion: TERMS_VERSION,
      },
    });
    return { email, id: user.id };
  };
  const signIn = (email: string, secret: string) =>
    auth.api.signInEmail({ body: { email, password: secret } });

  it("reset a forgotten password with an emailed code", async () => {
    const { email, id } = await signUp();
    await signIn(email, password);
    await auth.api.requestPasswordResetEmailOTP({ body: { email } });
    const result = await pool.query<{ value: string }>(
      "select value from verification where identifier = $1",
      [`forget-password-otp-${email}`]
    );
    const code = result.rows[0].value.split(":")[0];
    await auth.api.resetPasswordEmailOTP({
      body: { email, otp: code, password: "Brand-new-password-9" },
    });

    // Everyone who was signed in with the old password is out
    const sessions = await pool.query(
      "select 1 from session where user_id = $1",
      [id]
    );
    expect(sessions.rowCount).toBe(0);
    await expect(signIn(email, password)).rejects.toThrow();
    await signIn(email, "Brand-new-password-9");
    await pool.query("delete from verification where identifier like $1", [
      `%${email}`,
    ]);
  });

  it("keep suspended people out", async () => {
    const { email, id } = await signUp();
    await moderator().banUser({ userId: id, note });
    await expect(signIn(email, password)).rejects.toThrow(/suspended/);
  });

  it("can be made administrators by script", async () => {
    const { email, id } = await signUp();
    const grant = (...extra: string[]) =>
      promisify(execFile)(
        process.execPath,
        [
          "node_modules/tsx/dist/cli.mjs",
          "scripts/db.ts",
          "admin",
          email,
          ...extra,
        ],
        { cwd: process.cwd() }
      );
    const role = async () =>
      (await pool.query('select role from "user" where id = $1', [id])).rows[0]
        .role;
    await grant();
    expect(await role()).toBe("admin");
    await grant("--revoke");
    expect(await role()).toBe("user");
  });
});

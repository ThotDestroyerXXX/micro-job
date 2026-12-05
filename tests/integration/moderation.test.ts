import { randomUUID } from "node:crypto";
import type { ReactElement } from "react";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { sendEmail } from "@/lib/send-email";
import { getAppeal } from "@/modules/appeal/server/appeal";
import { reviewId } from "@/modules/report/config/report.config";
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

const note = "Private moderator note";
const plea = "I think this was a misunderstanding, please look again.";
const notFound = { code: "NOT_FOUND" };
const conflict = { code: "CONFLICT" };
const forbidden = { code: "FORBIDDEN" };

let pool: Pool;
let admin: string;

async function person(name = "Mod Tester", verified = true) {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, $2, $3, $4, now(), now())`,
    [id, name, testEmail("itest", id), verified]
  );
  return id;
}

async function addJob(owner: string, title = "Moderated job") {
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, workers_needed,
                      start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, 'remote', 50, 'Fixed Price', 1, current_date - 1, current_date + 1, true, true, current_date + 30, now())`,
    [id, owner, title]
  );
  return id;
}

/** Completed work, ready to be reviewed. */
async function finishedWork() {
  const [owner, worker] = [await person("Rev Owner"), await person()];
  const jobId = await addJob(owner);
  await callerFor(worker).job.applyToJob({
    jobId,
    coverLetter: "I have done this kind of work many times.",
  });
  const {
    items: [{ application }],
  } = await callerFor(worker).application.mine();
  const applicationId = application.id;
  await callerFor(owner).job.updateApplicationStatus({
    applicationId,
    newStatus: "accepted",
  });
  await callerFor(worker).application.requestCompletion({ applicationId });
  await callerFor(owner).application.confirmCompletion({ applicationId });
  const review = (userId: string, text: string) =>
    callerFor(userId).application.review({ applicationId, rating: 2, text });
  return { owner, worker, applicationId, review };
}

const report = (targetType: "job" | "user" | "review", targetId: string) => ({
  targetType,
  targetId,
  reason: "Offensive or abusive" as const,
  details: "This looks very wrong to me",
});

const notifications = async (userId: string) =>
  (await callerFor(userId).notification.list()).items.map((item) => ({
    type: item.type,
    body: item.body,
    link: item.link,
  }));

/** The emails sent to someone, once the ones under way have gone. */
async function emailsTo(userId: string) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return vi
    .mocked(sendEmail)
    .mock.calls.map(([call]) => call)
    .filter((call) => call.to === testEmail("itest", userId))
    .map((call) => ({
      subject: call.subject,
      ...(call.text as ReactElement<{ body: string; url?: string }>).props,
    }));
}

const moderator = () => callerFor(admin, "admin").admin;
const guest = () => callerFor(null).appeal;

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  admin = await person("Mina Moderator");
  await pool.query(`update "user" set role = 'admin' where id = $1`, [admin]);
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.query("delete from admin_action where admin_id is null");
  await pool.query(
    "delete from api_usage where key like 'report:%' or key like 'appeal:%'"
  );
  await pool.end();
});

describe("new reports", () => {
  it("reach the moderators by bell and email", async () => {
    const [owner, reporter] = [await person(), await person()];
    const jobId = await addJob(owner);
    await callerFor(reporter).report.create(report("job", jobId));

    const [open] = (await moderator().reports({ status: "open" })).items.filter(
      (item) => item.job?.id === jobId
    );
    expect(await notifications(admin)).toContainEqual(
      expect.objectContaining({
        type: "report_filed",
        link: `/admin?report=${open.id}`,
      })
    );
    expect((await emailsTo(admin)).map((mail) => mail.subject)).toContain(
      "New report about a job"
    );

    await moderator().closeReport({
      reportId: open.id,
      status: "dismissed",
      note,
    });
    const [told] = (await notifications(reporter)).filter(
      (item) => item.type === "report_closed"
    );
    expect(told.body).toContain("no action");
    expect(told.body).not.toContain(note);
    expect(await emailsTo(reporter)).toEqual([]);
  });
});

describe("reporting a review", () => {
  it("works only once the review can be read, and never for its author", async () => {
    const { owner, worker, applicationId, review } = await finishedWork();
    const target = reviewId(applicationId, "employer");
    const stranger = callerFor(await person()).report;
    await review(owner, "Rude words about the worker");
    // Still blind: nothing to report, and nothing to learn from trying
    await expect(
      stranger.create(report("review", target))
    ).rejects.toMatchObject(notFound);

    await review(worker, "The employer was fine");
    await expect(
      callerFor(owner).report.create(report("review", target))
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await callerFor(worker).report.create(report("review", target));

    const [open] = (await moderator().reports({ status: "open" })).items.filter(
      (item) => item.review?.applicationId === applicationId
    );
    expect(open.reported.id).toBe(owner);
    expect(open.review).toMatchObject({
      author: "employer",
      text: "Rude words about the worker",
      removed: false,
    });
    await moderator().removeReview({ applicationId, author: "employer", note });
    await expect(
      stranger.create(report("review", target))
    ).rejects.toMatchObject(notFound);
  });

  it("refuses made-up targets", async () => {
    const reporter = callerFor(await person()).report;
    for (const target of ["nothing", "a:b", `${randomUUID()}:employer`]) {
      await expect(
        reporter.create(report("review", target))
      ).rejects.toMatchObject(notFound);
    }
  });
});

describe("the lists of members and jobs", () => {
  it("are for moderators only", async () => {
    const outsider = callerFor(await person()).admin;
    for (const attempt of [
      () => outsider.members({}),
      () => outsider.jobs({}),
      () => outsider.appeals({ status: "open" }),
      () => outsider.decideAppeal({ appealId: "x", decision: "lifted", note }),
    ]) {
      await expect(attempt()).rejects.toMatchObject(forbidden);
    }
  });

  it("search, filter and page", async () => {
    const marker = `Quokka${Date.now().toString(36)}`;
    const ids: string[] = [];
    for (let index = 0; index < 22; index++) {
      ids.push(await person(`${marker} ${index}`));
    }
    const first = await moderator().members({ q: marker });
    expect(first.items).toHaveLength(20);
    const rest = await moderator().members({
      q: marker,
      cursor: first.nextCursor,
    });
    expect(rest.nextCursor).toBeNull();
    expect(
      new Set([...first.items, ...rest.items].map((item) => item.id))
    ).toEqual(new Set(ids));
    const byEmail = await moderator().members({
      q: testEmail("itest", ids[3]),
    });
    expect(byEmail.items).toMatchObject([
      { id: ids[3], email: testEmail("itest", ids[3]), banned: false },
    ]);
    // A wildcard is looked for as typed
    expect((await moderator().members({ q: `${marker}%1` })).items).toEqual([]);

    await moderator().banUser({ userId: ids[3], note });
    const suspended = await moderator().members({
      q: marker,
      filter: "flagged",
    });
    expect(suspended.items.map((item) => item.id)).toEqual([ids[3]]);

    const shown = await addJob(ids[0], `${marker} shown`);
    const hidden = await addJob(ids[1], `${marker} hidden`);
    await moderator().hideJob({ jobId: hidden, note });
    const all = await moderator().jobs({ q: `${marker} ` });
    expect(
      Object.fromEntries(all.items.map((item) => [item.id, item.state]))
    ).toMatchObject({ [shown]: "Listed", [hidden]: "Hidden" });
    const onlyHidden = await moderator().jobs({
      q: marker,
      filter: "flagged",
    });
    expect(onlyHidden.items.map((item) => item.id)).toEqual([hidden]);
  });
});

describe("suspension and appeal", () => {
  async function suspended(verified = true) {
    const id = await person("Sam Suspended", verified);
    await moderator().banUser({ userId: id, note: "Spamming employers." });
    const [mail] = await emailsTo(id);
    return { id, mail, token: mail?.url?.split("/appeal/")[1] ?? "" };
  }
  const appealOf = async (userId: string) =>
    (await moderator().appeals({ status: "open" })).items.find(
      (item) => item.userId === userId
    );

  it("emails the reason with a link that works once", async () => {
    const { id, mail, token } = await suspended();
    expect(mail.subject).toBe("Your MicroJob account is suspended");
    expect(mail.body).toContain("Spamming employers.");
    const stored = await pool.query(
      "select token_hash from appeal where user_id = $1",
      [id]
    );
    expect(stored.rows[0].token_hash).not.toContain(token);

    expect(await getAppeal(token)).toEqual({
      state: "open",
      reason: "Spamming employers.",
    });
    await expect(getAppeal(`${token}x`)).rejects.toMatchObject(notFound);
    await expect(
      guest().submit({ token: "x".repeat(43), message: plea })
    ).rejects.toMatchObject(notFound);
    await expect(
      guest().submit({ token, message: "Too short" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    // Not in the moderators' queue until something was written
    expect(await appealOf(id)).toBeUndefined();

    await guest().submit({ token, message: plea });
    await expect(
      guest().submit({ token, message: plea })
    ).rejects.toMatchObject(conflict);
    expect((await getAppeal(token)).state).toBe("waiting");
    expect(await appealOf(id)).toMatchObject({ message: plea });
    expect((await notifications(admin)).map((item) => item.type)).toContain(
      "appeal_filed"
    );
  });

  it("can be turned down, which keeps the suspension", async () => {
    const { id, token } = await suspended();
    await guest().submit({ token, message: plea });
    const { id: appealId } = (await appealOf(id))!;
    const decide = () =>
      moderator().decideAppeal({ appealId, decision: "upheld", note });
    await decide();
    await expect(decide()).rejects.toMatchObject(conflict);
    expect((await getAppeal(token)).state).toBe("upheld");
    const answer = (await emailsTo(id)).at(-1)!;
    expect(answer.subject).toBe("Your appeal was reviewed");
    expect(answer.body).not.toContain(note);
    expect(
      (await moderator().log()).items.map((entry) => entry.action)
    ).toContain("uphold_ban");
  });

  it("can be accepted, which lets the person back", async () => {
    const { id, token } = await suspended();
    await guest().submit({ token, message: plea });
    const { id: appealId } = (await appealOf(id))!;
    await moderator().decideAppeal({ appealId, decision: "lifted", note });
    const stored = await pool.query('select banned from "user" where id = $1', [
      id,
    ]);
    expect(stored.rows[0].banned).toBe(false);
    expect((await getAppeal(token)).state).toBe("lifted");
    expect((await emailsTo(id)).at(-1)!.subject).toBe(
      "Your account is restored"
    );
  });

  it("closes when the suspension is lifted some other way", async () => {
    const { id, token } = await suspended();
    await moderator().unbanUser({ userId: id, note });
    expect((await getAppeal(token)).state).toBe("lifted");
    await expect(
      guest().submit({ token, message: plea })
    ).rejects.toMatchObject(conflict);

    // A new suspension has a link of its own; the old one stays used up
    await moderator().banUser({ userId: id, note: "Again." });
    await expect(
      guest().submit({ token, message: plea })
    ).rejects.toMatchObject(conflict);
  });

  it("writes only to proven addresses", async () => {
    const { mail } = await suspended(false);
    expect(mail).toBeUndefined();
  });
});

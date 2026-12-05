import { randomUUID } from "node:crypto";
import type { ReactElement } from "react";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/unsubscribe/route";
import { sendEmail } from "@/lib/send-email";
import { exportAccount } from "@/modules/account/server/export";
import { sendReminders } from "@/modules/application/server/reminders";
import { findChatPhoto } from "@/modules/chat/server/chat";
import { signParams } from "@/modules/photo/server/cloudinary";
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
const conflict = { code: "CONFLICT" };
const notFound = { code: "NOT_FOUND" };
const badRequest = { code: "BAD_REQUEST" };

let pool: Pool;
let admin: string;

async function person(name = "Message Tester") {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, phone_number, created_at, updated_at)
     values ($1, $2, $3, true, '+628333333333', now(), now())`,
    [id, name, testEmail("itest", id)]
  );
  return id;
}

async function addJob(
  owner: string,
  { title = "Message job", needed = 1, start = -1, end = 1, expires = 30 } = {}
) {
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, workers_needed,
                      start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, 'remote', 50, 'Fixed Price', $4,
             current_date + $5::int, current_date + $6::int, true, true, current_date + $7::int, now())`,
    [id, owner, title, needed, start, end, expires]
  );
  return id;
}

const one = async (sql: string, ...values: unknown[]) =>
  (await pool.query(sql, values)).rows[0];

async function apply(jobId: string, worker: string) {
  await callerFor(worker).job.applyToJob({ jobId, coverLetter });
  return (
    await one(
      "select id from job_application where job_id = $1 and user_id = $2",
      jobId,
      worker
    )
  ).id as string;
}

const accept = (owner: string, applicationId: string) =>
  callerFor(owner).job.updateApplicationStatus({
    applicationId,
    newStatus: "accepted",
  });

const status = async (applicationId: string) =>
  (await one("select status from job_application where id = $1", applicationId))
    .status;

async function work(options?: Parameters<typeof addJob>[1]) {
  const [owner, worker] = [await person("Oda Owner"), await person("Wim Work")];
  const jobId = await addJob(owner, options);
  const applicationId = await apply(jobId, worker);
  return { owner, worker, jobId, applicationId };
}

const bell = async (userId: string) =>
  (await callerFor(userId).notification.list()).items;
const titles = async (userId: string, type: string) =>
  (await bell(userId))
    .filter((item) => item.type === type)
    .map((item) => item.title);

/** The emails sent to someone, once the ones under way have gone. */
async function emailsTo(userId: string) {
  await new Promise((resolve) => setTimeout(resolve, 700));
  return vi
    .mocked(sendEmail)
    .mock.calls.map(([call]) => call)
    .filter((call) => call.to === testEmail("itest", userId))
    .map((call) => ({
      subject: call.subject,
      headers: call.headers,
      ...(call.text as ReactElement<{ unsubscribeUrl?: string }>).props,
    }));
}

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  admin = await person("Max Moderator");
  await pool.query(`update "user" set role = 'admin' where id = $1`, [admin]);
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.query("delete from admin_action where admin_id is null");
  await pool.query(
    "delete from api_usage where key like 'message:%' or key like 'report:%' or key like 'uploads%'"
  );
  await pool.end();
});

describe("blocking", () => {
  it("closes what is undecided, both ways, without saying why", async () => {
    const [blocker, other] = [await person("Bea"), await person("Otto")];
    const mine = await addJob(blocker, { title: "Bea job" });
    const theirs = await addJob(other, { title: "Otto job" });
    const received = await apply(mine, other);
    const sent = await apply(theirs, blocker);

    await callerFor(blocker).block.add({ userId: other });
    expect(await status(received)).toBe("rejected");
    expect(await status(sent)).toBe("withdrawn");
    const told = JSON.stringify(await bell(other));
    expect(told).toContain("Application not accepted: Bea job");
    expect(told).toContain("Application withdrawn: Otto job");
    expect(told.toLowerCase()).not.toContain("block");
    expect((await callerFor(blocker).block.list())[0].id).toBe(other);
    // Only the one who blocked can tell
    expect(await callerFor(other).block.list()).toEqual([]);
    expect(
      (await callerFor(other).user.profile({ userId: blocker })).blockedByMe
    ).toBe(false);
  });

  it("stops applying, accepting and writing, until unblocked", async () => {
    const [owner, worker] = [await person(), await person()];
    const jobId = await addJob(owner);
    await callerFor(worker).block.add({ userId: owner });
    for (const [applicant, target] of [
      [worker, jobId],
      [owner, await addJob(worker)],
    ]) {
      await expect(
        callerFor(applicant).job.applyToJob({ jobId: target, coverLetter })
      ).rejects.toMatchObject({
        ...conflict,
        message: "You cannot apply to this job.",
      });
    }
    expect((await callerFor(worker).job.getOne({ jobId })).closedReason).toBe(
      "removed"
    );
    const recommended = (await callerFor(worker).dashboard.getDashboardData())
      .recommended.jobs;
    expect(recommended.map((item) => item.job.userId)).not.toContain(owner);

    await callerFor(worker).block.remove({ userId: owner });
    const applicationId = await apply(jobId, worker);
    // A block that arrives together with an acceptance still holds
    await pool.query(
      "insert into block (blocker_id, blocked_id, created_at) values ($1, $2, now())",
      [owner, worker]
    );
    await expect(accept(owner, applicationId)).rejects.toMatchObject(conflict);
    await expect(
      callerFor(worker).chat.send({ applicationId, body: "Hello" })
    ).rejects.toMatchObject(conflict);
    const thread = await callerFor(worker).chat.conversation({ applicationId });
    expect(thread.state.canWrite).toBe(false);
    expect(thread.blockedByMe).toBe(false);
  });

  it("keeps the chat of accepted work until it ends", async () => {
    const { owner, worker, applicationId } = await work();
    await accept(owner, applicationId);
    await callerFor(owner).block.add({ userId: worker });
    await callerFor(worker).chat.send({ applicationId, body: "Still coming" });
    const during = await callerFor(worker).chat.conversation({ applicationId });
    expect(during.state.canWrite).toBe(true);
    expect(during.contact).not.toBeNull();
    expect(
      (await callerFor(worker).application.mine()).items[0].contact
    ).not.toBeNull();

    await callerFor(worker).application.requestCompletion({ applicationId });
    await callerFor(owner).application.confirmCompletion({ applicationId });
    const after = await callerFor(worker).chat.conversation({ applicationId });
    expect(after.state.canWrite).toBe(false);
    expect(after.contact).toBeNull();
    expect(
      (await callerFor(worker).application.mine()).items[0].contact
    ).toBeNull();
  });

  it("does not let a blocked applicant come back when a position opens", async () => {
    const owner = await person();
    const jobId = await addJob(owner, { needed: 1 });
    const [chosen, waiting] = [await person(), await person()];
    const first = await apply(jobId, chosen);
    const second = await apply(jobId, waiting);
    await accept(owner, first);
    expect(await status(second)).toBe("rejected");
    await callerFor(owner).block.add({ userId: waiting });
    await callerFor(owner).application.cancel({
      applicationId: first,
      reason: "Plans changed completely",
    });
    expect(await status(second)).toBe("rejected");
  });

  it("cannot be turned on oneself", async () => {
    const me = await person();
    await expect(callerFor(me).block.add({ userId: me })).rejects.toMatchObject(
      badRequest
    );
    await expect(
      callerFor(me).block.add({ userId: randomUUID() })
    ).rejects.toMatchObject(notFound);
  });
});

describe("email settings", () => {
  it("stop one kind of email, never the bell", async () => {
    const owner = await person();
    await callerFor(owner).notification.setPreference({
      group: "applications",
      enabled: false,
    });
    await apply(await addJob(owner), await person());
    expect(await titles(owner, "application_received")).toHaveLength(1);
    expect(await emailsTo(owner)).toEqual([]);
    expect((await callerFor(owner).notification.preferences()).work).toBe(true);
  });

  it("can be changed from the email itself", async () => {
    const owner = await person();
    await apply(await addJob(owner), await person());
    const [mail] = await emailsTo(owner);
    const link = new URL(mail.unsubscribeUrl!);
    const oneClick = mail.headers!["List-Unsubscribe"].slice(1, -1);
    expect(mail.headers!["List-Unsubscribe-Post"]).toBe(
      "List-Unsubscribe=One-Click"
    );
    const wanted = {
      userId: link.searchParams.get("u")!,
      group: "applications" as const,
      signature: link.searchParams.get("s")!,
    };
    await expect(
      callerFor(null).notification.unsubscribe({ ...wanted, signature: "no" })
    ).rejects.toMatchObject(badRequest);

    // Opening the address changes nothing
    const opened = GET(new Request(oneClick));
    expect(opened.headers.get("location")).toContain("/unsubscribe?");
    expect(
      (await callerFor(owner).notification.preferences()).applications
    ).toBe(true);
    const forged = oneClick.replace("g=applications", "g=work");
    expect((await POST(new Request(forged, { method: "POST" }))).status).toBe(
      400
    );
    expect((await POST(new Request(oneClick, { method: "POST" }))).status).toBe(
      200
    );
    expect(
      (await callerFor(owner).notification.preferences()).applications
    ).toBe(false);
  });

  it("now include reviews", async () => {
    const { owner, worker, applicationId } = await work();
    await accept(owner, applicationId);
    await callerFor(worker).application.requestCompletion({ applicationId });
    await callerFor(owner).application.confirmCompletion({ applicationId });
    await callerFor(worker).application.review({
      applicationId,
      rating: 5,
      text: "A very good employer",
    });
    expect((await emailsTo(owner)).map((mail) => mail.subject)).toContain(
      "You were reviewed: Message job"
    );
  });
});

describe("reminders", () => {
  const complete = async (applicationId: string, daysAgo: number) =>
    pool.query(
      `update job_application set status = 'completed',
              completed_at = (now() at time zone 'utc') - make_interval(days => $2)
        where id = $1`,
      [applicationId, daysAgo]
    );

  it("are sent once, to the people concerned", async () => {
    const tomorrow = await work({ title: "Soon", start: 1, end: 2 });
    await accept(tomorrow.owner, tomorrow.applicationId);
    const ended = await work({ title: "Over", start: -5, end: -2 });
    await accept(ended.owner, ended.applicationId);
    const closing = await work({ title: "Review me", start: -30, end: -20 });
    await accept(closing.owner, closing.applicationId);
    await complete(closing.applicationId, 12);
    await pool.query(
      "update job_application set employer_rating = 4 where id = $1",
      [closing.applicationId]
    );
    const lonely = await person();
    await addJob(lonely, { title: "Nobody", start: 5, end: 6, expires: -3 });

    // Not due: just completed, already marked done, someone accepted, long ago
    const fresh = await work({ title: "Fresh", start: -30, end: -20 });
    await accept(fresh.owner, fresh.applicationId);
    await complete(fresh.applicationId, 2);
    const marked = await work({ title: "Marked", start: -5, end: -2 });
    await accept(marked.owner, marked.applicationId);
    await callerFor(marked.worker).application.requestCompletion({
      applicationId: marked.applicationId,
    });
    const filled = await work({ title: "Filled", start: 5, end: 6 });
    await accept(filled.owner, filled.applicationId);
    await pool.query(
      "update job set expires_at = current_date - 3 where id = $1",
      [filled.jobId]
    );
    const old = await person();
    await addJob(old, { title: "Ancient", expires: -30 });

    await sendReminders();
    await sendReminders();

    for (const side of [tomorrow.owner, tomorrow.worker]) {
      expect(await titles(side, "reminder")).toEqual([
        "Work starts tomorrow: Soon",
      ]);
    }
    expect(await titles(ended.worker, "reminder")).toEqual([
      "Is the work done? Over",
    ]);
    expect(await titles(closing.worker, "reminder")).toEqual([
      "Reviewing closes soon: Review me",
    ]);
    // The employer has written already
    expect(await titles(closing.owner, "reminder")).toEqual([]);
    expect(await titles(lonely, "reminder")).toEqual([
      "No one accepted yet: Nobody",
    ]);
    for (const quiet of [fresh.worker, marked.worker, filled.owner, old]) {
      expect(await titles(quiet, "reminder")).toEqual([]);
    }
    expect((await emailsTo(lonely)).map((mail) => mail.subject)).toEqual([
      "No one accepted yet: Nobody",
    ]);
  });
});

describe("photos, edits and deletions", () => {
  async function photoFor(userId: string) {
    const ticket = await callerFor(userId).photo.createUpload({ kind: "chat" });
    return {
      publicId: ticket.publicId,
      version: 1,
      signature: signParams(
        { public_id: ticket.publicId, version: "1" },
        "fake-secret"
      ),
    };
  }
  const read = (userId: string, applicationId: string) =>
    callerFor(userId).chat.conversation({ applicationId });
  const viewer = (id: string, isAdmin = false) => ({ id, isAdmin });

  it("takes only a photo the sender really uploaded", async () => {
    const { owner, worker, applicationId } = await work();
    const own = await photoFor(worker);
    for (const photo of [
      { ...own, signature: "wrong" },
      await photoFor(owner),
    ]) {
      await expect(
        callerFor(worker).chat.send({ applicationId, photo })
      ).rejects.toMatchObject(badRequest);
    }
    await callerFor(worker).chat.send({ applicationId, photo: own });
    const [sent] = (await read(owner, applicationId)).messages;
    expect(sent).toMatchObject({ photo: true, body: "", mine: false });
    expect(JSON.stringify(sent)).not.toContain(own.publicId);
    expect((await callerFor(owner).chat.conversations())[0].preview).toBe(
      "Photo"
    );

    // The two sides, and nobody else; a moderator only through a report
    for (const side of [owner, worker]) {
      expect(await findChatPhoto(sent.id, viewer(side))).toMatchObject({
        publicId: own.publicId,
      });
    }
    expect(await findChatPhoto(sent.id, viewer(await person()))).toBeNull();
    expect(await findChatPhoto(sent.id, viewer(admin, true))).toBeNull();
    await callerFor(owner).report.create({
      targetType: "message",
      targetId: sent.id,
      reason: "Offensive or abusive",
      details: "This picture is not acceptable",
    });
    expect(await findChatPhoto(sent.id, viewer(admin, true))).not.toBeNull();

    await callerFor(worker).chat.remove({ messageId: sent.id });
    expect(await findChatPhoto(sent.id, viewer(owner))).toBeNull();
    expect(await findChatPhoto(sent.id, viewer(worker))).toBeNull();
    expect(await findChatPhoto(sent.id, viewer(admin, true))).not.toBeNull();
  });

  it("lets only the writer edit, for a while, and keeps the earlier text", async () => {
    const { owner, worker, applicationId } = await work();
    await callerFor(worker).chat.send({ applicationId, body: "Rude words" });
    const [{ id: messageId }] = (await read(worker, applicationId)).messages;
    for (const attempt of [
      () => callerFor(owner).chat.edit({ messageId, body: "Not mine" }),
      () => callerFor(owner).chat.remove({ messageId }),
    ]) {
      await expect(attempt()).rejects.toMatchObject(notFound);
    }
    await callerFor(worker).chat.edit({ messageId, body: "Kind words" });
    expect((await read(owner, applicationId)).messages[0]).toMatchObject({
      body: "Kind words",
      edited: true,
      canEdit: false,
      canDelete: false,
    });

    await callerFor(owner).report.create({
      targetType: "message",
      targetId: messageId,
      reason: "Offensive or abusive",
      details: "It said something else before",
    });
    await pool.query(
      "update message set created_at = created_at - interval '20 minutes' where id = $1",
      [messageId]
    );
    expect((await read(worker, applicationId)).messages[0]).toMatchObject({
      canEdit: false,
      canDelete: true,
    });
    await expect(
      callerFor(worker).chat.edit({ messageId, body: "Too late" })
    ).rejects.toMatchObject(conflict);

    await callerFor(worker).chat.remove({ messageId });
    const [gone] = (await read(owner, applicationId)).messages;
    expect(gone).toMatchObject({ body: "", deleted: true, edited: false });
    expect((await callerFor(owner).chat.conversations())[0].preview).toBe(
      "Message deleted"
    );
    expect(await callerFor(owner).chat.unreadCount()).toBe(0);
    await expect(
      callerFor(worker).chat.remove({ messageId })
    ).rejects.toMatchObject(conflict);
    for (const side of [owner, worker]) {
      const copy = JSON.stringify(await exportAccount(side));
      expect(copy).not.toContain("Kind words");
      expect(copy).not.toContain("Rude words");
    }

    // The moderator reads what was really said
    const [shown] = (
      await callerFor(admin, "admin").admin.reports({ status: "open" })
    ).items
      .flatMap((item) => item.messages)
      .filter((item) => item.id === messageId);
    expect(shown.body).toBe("Kind words");
    expect(shown.revisions).toMatchObject([{ body: "Rude words" }]);
    expect(shown.deletedAt).not.toBeNull();
  });

  it("allows no changes once the chat is closed", async () => {
    const { owner, worker, applicationId } = await work();
    await callerFor(worker).chat.send({ applicationId, body: "Before" });
    const [{ id: messageId }] = (await read(worker, applicationId)).messages;
    await callerFor(owner).block.add({ userId: worker });
    for (const attempt of [
      () => callerFor(worker).chat.edit({ messageId, body: "After" }),
      () => callerFor(worker).chat.remove({ messageId }),
    ]) {
      await expect(attempt()).rejects.toMatchObject(conflict);
    }
  });
});

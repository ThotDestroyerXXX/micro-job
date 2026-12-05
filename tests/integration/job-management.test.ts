import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { auth } from "@/lib/auth";
import { sendEmail } from "@/lib/send-email";
import type { JobUpdate } from "@/modules/job/config/job.config";
import { findEditableJob } from "@/modules/job/server/manage";
import { fakeDestroyed, signParams } from "@/modules/photo/server/cloudinary";
import { TERMS_VERSION } from "@/modules/legal/config/legal";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

vi.mock("@/lib/send-email", () => ({ sendEmail: vi.fn() }));

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string, emailVerified = true) =>
  createCaller({ userId, userRole: "user", isBanned: false, emailVerified });

const owner = randomUUID();
const first = randomUUID();
const second = randomUUID();
const third = randomUUID();
const stranger = randomUUID();
const coverLetter = "I have done this kind of work many times.";
const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

let pool: Pool;

async function addUser(id: string, verified = true) {
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Managing Tester', $2, $3, now(), now())`,
    [id, testEmail("itest", id), verified]
  );
}

/** A photo as the browser reports it after uploading. */
async function upload(userId: string, kind: "job" | "avatar" = "job") {
  const { publicId } = await callerFor(userId).photo.createUpload({ kind });
  return {
    publicId,
    version: 1,
    signature: signParams({ public_id: publicId, version: "1" }, "fake-secret"),
  };
}

const posting = {
  title: "Managed job",
  category: "Pet Care" as const,
  job_type: "One-time" as const,
  short_description: "Walk a friendly dog",
  description: "Walk a friendly dog around the park for an hour.",
  location_type: "remote" as const,
  schedule: [
    { day: "Monday" as const, start_time: "09:00", end_time: "17:00" },
  ] as [{ day: "Monday"; start_time: string; end_time: string }],
  required_skills: [],
  experience_level: "Any Level" as const,
  pay_amount: 20,
  pay_type: "Hourly" as const,
  preferred_payment_method: "Cash" as const,
  workers_needed: 2,
  is_visible: true,
  is_active: true,
  start_date: inDays(3),
  end_date: inDays(4),
  expires_at: inDays(2),
};

const postJob = (changes: Partial<typeof posting> & object = {}) =>
  callerFor(owner).job.createJob({ ...posting, ...changes });

/** An edit that changes nothing unless told to. */
async function edit(
  jobId: string,
  changes: {
    details?: Partial<JobUpdate["details"]>;
    terms?: Partial<NonNullable<JobUpdate["terms"]>> | null;
    as?: string;
  } = {}
) {
  const { title, category, short_description, description } = posting;
  const stored = (
    await pool.query(
      "select workers_needed, expires_at::text, pay_amount::float8 from job where id = $1",
      [jobId]
    )
  ).rows[0];
  const terms = {
    job_type: posting.job_type,
    location_type: posting.location_type,
    schedule: posting.schedule,
    pay_amount: stored.pay_amount,
    pay_type: posting.pay_type,
    preferred_payment_method: posting.preferred_payment_method,
    start_date: posting.start_date,
    end_date: posting.end_date,
  };
  return callerFor(changes.as ?? owner).job.updateJob({
    jobId,
    details: {
      title,
      category,
      short_description,
      description,
      required_skills: [],
      experience_level: posting.experience_level,
      workers_needed: stored.workers_needed,
      is_visible: true,
      expires_at: stored.expires_at,
      photos: [],
      ...changes.details,
    },
    terms: changes.terms === null ? undefined : { ...terms, ...changes.terms },
  });
}

const apply = (userId: string, jobId: string) =>
  callerFor(userId).job.applyToJob({ jobId, coverLetter });

async function applicationsOf(jobId: string) {
  const result = await pool.query(
    "select id, user_id, status, auto_rejected from job_application where job_id = $1",
    [jobId]
  );
  return new Map(result.rows.map((row) => [row.user_id, row]));
}

async function decide(
  jobId: string,
  userId: string,
  newStatus: "accepted" | "rejected" = "accepted"
) {
  const applicationId = (await applicationsOf(jobId)).get(userId).id;
  return callerFor(owner).job.updateApplicationStatus({
    applicationId,
    newStatus,
  });
}

const notificationsFor = async (userId: string, jobId: string) =>
  (await callerFor(userId).notification.list()).items.filter((item) =>
    item.link.endsWith(jobId)
  );
const typesFor = async (userId: string, jobId: string) =>
  (await notificationsFor(userId, jobId)).map((item) => item.type).sort();

const emailsTo = (userId: string) =>
  vi
    .mocked(sendEmail)
    .mock.calls.filter(([mail]) => mail.to === testEmail("itest", userId))
    .map(([mail]) => mail.subject);

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  await Promise.all(
    [owner, first, second, third, stranger].map((id) => addUser(id))
  );
});

beforeEach(() => {
  vi.mocked(sendEmail).mockReset();
  fakeDestroyed.length = 0;
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.query("delete from api_usage where key like 'uploads:%'");
  await pool.end();
});

describe("email verification", () => {
  it("is needed to post and to apply", async () => {
    const unproven = callerFor(stranger, false);
    await expect(unproven.job.createJob(posting)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const { jobId } = await postJob();
    await expect(
      unproven.job.applyToJob({ jobId, coverLetter })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    // Saving stays open to everyone signed in
    await unproven.job.toogleSaveJob({ jobId });
  });
});

describe("ownership", () => {
  it("keeps other people from changing, closing or deleting a job", async () => {
    const { jobId } = await postJob();
    const intruder = callerFor(stranger).job;
    const notFound = { code: "NOT_FOUND" };
    await expect(edit(jobId, { as: stranger })).rejects.toMatchObject(notFound);
    await expect(
      intruder.setJobOpen({ jobId, open: false })
    ).rejects.toMatchObject(notFound);
    await expect(intruder.deleteJob({ jobId })).rejects.toMatchObject(notFound);
    expect(await findEditableJob(jobId, stranger)).toBeNull();
    expect((await findEditableJob(jobId, owner))?.job.id).toBe(jobId);
  });
});

describe("notifications", () => {
  it("tells the owner about applications and applicants about decisions", async () => {
    const { jobId } = await postJob({ workers_needed: 1 });
    await apply(first, jobId);
    await apply(second, jobId);
    expect(await typesFor(owner, jobId)).toEqual([
      "application_received",
      "application_received",
    ]);

    await decide(jobId, first);
    expect(await typesFor(first, jobId)).toEqual(["application_accepted"]);
    // The job filled, which turned the other applicant away
    expect(await typesFor(second, jobId)).toEqual(["application_rejected"]);

    await vi.waitFor(() => {
      expect(emailsTo(owner)).toHaveLength(2);
      expect(emailsTo(first)).toEqual(["You were accepted: Managed job"]);
      expect(emailsTo(second)).toHaveLength(1);
    });
  });

  it("does not undo an action when email fails", async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error("mail server down"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const { jobId } = await postJob();
    await apply(first, jobId);
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalled());
    expect((await applicationsOf(jobId)).size).toBe(1);
    quiet.mockRestore();
  });

  it("belong to their recipient only", async () => {
    const { jobId } = await postJob();
    await apply(first, jobId);
    const [mine] = await notificationsFor(owner, jobId);
    const unread = () => callerFor(owner).notification.unreadCount();
    const before = await unread();

    await callerFor(stranger).notification.markRead({ id: mine.id });
    expect(await unread()).toBe(before);
    await callerFor(owner).notification.markRead({ id: mine.id });
    expect(await unread()).toBe(before - 1);
    await callerFor(owner).notification.markAllRead();
    expect(await unread()).toBe(0);
  });
});

describe("editing", () => {
  it("tells waiting applicants when the terms change", async () => {
    const { jobId } = await postJob();
    await apply(first, jobId);
    await apply(second, jobId);
    await decide(jobId, second, "rejected");

    await edit(jobId, { details: { title: "A new title" } });
    expect(await typesFor(first, jobId)).toEqual([]);

    await edit(jobId, { terms: { pay_amount: 25 } });
    const [notice] = await notificationsFor(first, jobId);
    expect(notice).toMatchObject({ type: "job_changed" });
    expect(notice.body).toContain("changed the pay.");
    expect(await typesFor(second, jobId)).toEqual(["application_rejected"]);
  });

  it("stops emailing about changes after a few in one day", async () => {
    const { jobId } = await postJob();
    await apply(third, jobId);
    for (const pay_amount of [21, 22, 23, 24, 25]) {
      await edit(jobId, { terms: { pay_amount } });
    }
    expect(await typesFor(third, jobId)).toHaveLength(5);
    await vi.waitFor(() => expect(emailsTo(third)).toHaveLength(3));
  });

  it("locks the terms once someone is accepted", async () => {
    const { jobId } = await postJob();
    await apply(first, jobId);
    await decide(jobId, first);

    await expect(
      edit(jobId, { terms: { pay_amount: 1 } })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await edit(jobId, {
      terms: null,
      details: { title: "Still editable", expires_at: inDays(10) },
    });
    expect((await findEditableJob(jobId, owner))?.job).toMatchObject({
      title: "Still editable",
      expires_at: inDays(10),
      pay_amount: "20.00",
    });
  });

  it("refuses fewer positions than people accepted", async () => {
    const { jobId } = await postJob();
    await apply(first, jobId);
    await apply(second, jobId);
    await decide(jobId, first);
    await decide(jobId, second);
    await expect(
      edit(jobId, { terms: null, details: { workers_needed: 1 } })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("brings back those turned away only because the job was full", async () => {
    const { jobId } = await postJob({ workers_needed: 1 });
    await apply(first, jobId);
    await apply(second, jobId);
    await apply(third, jobId);
    await decide(jobId, third, "rejected");
    await decide(jobId, first);

    const result = await edit(jobId, {
      terms: null,
      details: { workers_needed: 2 },
    });
    expect(result.restored).toBe(1);
    const applications = await applicationsOf(jobId);
    expect(applications.get(second).status).toBe("applied");
    // Declined by the employer: stays declined
    expect(applications.get(third).status).toBe("rejected");
    expect(await typesFor(second, jobId)).toEqual([
      "application_rejected",
      "application_restored",
    ]);

    // Lowering the number back fills the job again
    const lowered = await edit(jobId, {
      terms: null,
      details: { workers_needed: 1 },
    });
    expect(lowered.rejected).toBe(1);
    expect((await applicationsOf(jobId)).get(second)).toMatchObject({
      status: "rejected",
      auto_rejected: true,
    });
  });
});

describe("closing", () => {
  it("stops new applications and leaves pending ones to decide", async () => {
    const { jobId } = await postJob();
    await apply(first, jobId);
    await callerFor(owner).job.setJobOpen({ jobId, open: false });

    await expect(apply(second, jobId)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    expect((await applicationsOf(jobId)).get(first).status).toBe("applied");
    await decide(jobId, first);

    await callerFor(owner).job.setJobOpen({ jobId, open: true });
    await apply(second, jobId);
  });

  it("cannot reopen past the deadline", async () => {
    const { jobId } = await postJob();
    await callerFor(owner).job.setJobOpen({ jobId, open: false });
    await pool.query(
      "update job set expires_at = current_date - 5 where id = $1",
      [jobId]
    );
    await expect(
      callerFor(owner).job.setJobOpen({ jobId, open: true })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("deleting", () => {
  it("is refused once someone is accepted", async () => {
    const { jobId } = await postJob();
    await apply(first, jobId);
    await decide(jobId, first);
    await expect(
      callerFor(owner).job.deleteJob({ jobId })
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("hides the job from everyone, keeps it, and tells applicants", async () => {
    const { jobId } = await postJob({ title: "Doomed Xylocarp job" });
    await apply(first, jobId);
    await callerFor(second).job.toogleSaveJob({ jobId });
    await callerFor(owner).job.deleteJob({ jobId });

    const gone = { code: "NOT_FOUND" };
    for (const userId of [owner, first, second]) {
      await expect(
        callerFor(userId).job.getOne({ jobId })
      ).rejects.toMatchObject(gone);
    }
    await expect(apply(third, jobId)).rejects.toMatchObject(gone);
    await expect(edit(jobId)).rejects.toMatchObject(gone);
    const found = await callerFor(third).job.getAll({ q: "xylocarp" });
    expect(found.total).toBe(0);
    expect(
      (await callerFor(second).job.getSaved()).items.map((item) => item.job.id)
    ).not.toContain(jobId);
    const own = await callerFor(owner).job.getOwnJobs();
    expect(own.jobs.map((item) => item.id)).not.toContain(jobId);
    const activity = await callerFor(first).dashboard.recentActivity();
    expect(activity.items.map((item) => item.job.id)).not.toContain(jobId);

    const kept = await pool.query("select deleted_at from job where id = $1", [
      jobId,
    ]);
    expect(kept.rows[0].deleted_at).not.toBeNull();
    expect((await applicationsOf(jobId)).get(first).status).toBe("rejected");
    const { items: notices } = await callerFor(first).notification.list();
    expect(notices[0]).toMatchObject({ type: "job_removed", link: "/job" });
    await vi.waitFor(() => expect(emailsTo(first)).toHaveLength(1));
  });
});

describe("photos", () => {
  const urlsOf = async (jobId: string) =>
    (await callerFor(owner).job.getOne({ jobId })).photos;

  it("stores proven uploads in order, the first as cover", async () => {
    const photos = [await upload(owner), await upload(owner)];
    const { jobId } = await callerFor(owner).job.createJob({
      ...posting,
      title: "Pictured Quibble job",
      photos,
    });
    const urls = await urlsOf(jobId);
    expect(urls).toHaveLength(2);
    expect(urls[0]).toContain(photos[0].publicId);
    const list = await callerFor(null as never).job.getAll({ q: "quibble" });
    expect(list.items[0].job.coverUrl).toBe(urls[0]);
  });

  it("refuses unproven, borrowed and too many photos", async () => {
    const mine = await upload(owner);
    const theirs = await upload(stranger);
    for (const photos of [
      [{ ...mine, signature: "forged" }],
      [theirs],
      [{ publicId: mine.publicId }],
      [mine, mine],
      await Promise.all([1, 2, 3, 4, 5].map(() => upload(owner))),
    ]) {
      await expect(
        callerFor(owner).job.createJob({ ...posting, photos })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
  });

  it("deletes a removed file only when no job shows it any more", async () => {
    const [kept, removed] = [await upload(owner), await upload(owner)];
    const { jobId } = await callerFor(owner).job.createJob({
      ...posting,
      photos: [kept, removed],
    });
    // A duplicate shows the same files
    const copy = await callerFor(owner).job.createJob({
      ...posting,
      photos: [{ publicId: removed.publicId }],
    });

    await edit(jobId, { details: { photos: [{ publicId: kept.publicId }] } });
    expect(fakeDestroyed).toEqual([]);
    expect(await urlsOf(jobId)).toHaveLength(1);

    await edit(copy.jobId, { details: { photos: [] } });
    expect(fakeDestroyed).toEqual([removed.publicId]);
  });

  it("sets and replaces a profile photo", async () => {
    const image = async () =>
      (await pool.query('select image from "user" where id = $1', [first]))
        .rows[0].image;
    const one = await upload(first, "avatar");
    await callerFor(first).photo.setAvatar({ photo: one });
    expect(await image()).toContain(one.publicId);

    await expect(
      callerFor(first).photo.setAvatar({
        photo: await upload(stranger, "avatar"),
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await callerFor(first).photo.setAvatar({
      photo: await upload(first, "avatar"),
    });
    await callerFor(first).photo.setAvatar({ photo: null });
    expect(await image()).toBeNull();
    expect(fakeDestroyed).toHaveLength(2);
  });

  it("cannot be pointed elsewhere through the sign-up API", async () => {
    const email = testEmail("itest", randomUUID());
    await auth.api.signUpEmail({
      body: {
        email,
        password: "Itest-password-123",
        name: "Sign Up",
        termsVersion: TERMS_VERSION,
        image: "https://example.com/tracker.png",
      },
    });
    const result = await pool.query(
      'select image from "user" where email = $1',
      [email]
    );
    expect(result.rows[0].image).toBeNull();
  });
});

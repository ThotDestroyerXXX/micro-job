import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { currentDay } from "@/lib/dates";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string) =>
  createCaller({
    userId,
    userRole: "user",
    isBanned: false,
    emailVerified: true,
  });

const owner = randomUUID();
const workers = [randomUUID(), randomUUID(), randomUUID()];
const coverLetter = "I have done this kind of work many times.";
let pool: Pool;

async function addUser(id: string) {
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Integration', $2, true, now(), now())`,
    [id, testEmail("itest", id)]
  );
}

async function addJob(
  options: {
    needed?: number;
    expires?: string;
    active?: boolean;
  } = {}
) {
  const { needed = 1, expires = "2999-01-01", active = true } = options;
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, workers_needed, is_visible, is_active, expires_at, created_at)
     values ($1, $2, 'Rules job', $3, true, $4, $5, now())`,
    [id, owner, needed, active, expires]
  );
  return id;
}

const apply = (userId: string, jobId: string) =>
  callerFor(userId).job.applyToJob({ jobId, coverLetter });

async function applications(jobId: string) {
  const result = await pool.query<{
    id: string;
    user_id: string;
    status: string;
    accepted_at: Date | null;
  }>(
    "select id, user_id, status, accepted_at from job_application where job_id = $1",
    [jobId]
  );
  return new Map(result.rows.map((row) => [row.user_id, row]));
}

const decide = (
  applicationId: string,
  newStatus: "accepted" | "rejected",
  userId = owner
) =>
  callerFor(userId).job.updateApplicationStatus({ applicationId, newStatus });

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  await Promise.all([owner, ...workers].map(addUser));
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.end();
});

describe("applying", () => {
  it("is refused for your own, expired or inactive jobs", async () => {
    const open = await addJob();
    await expect(apply(owner, open)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    for (const jobId of [
      await addJob({ expires: "2000-01-01" }),
      await addJob({ active: false }),
    ]) {
      await expect(apply(workers[0], jobId)).rejects.toMatchObject({
        code: "CONFLICT",
      });
    }
  });

  it("works on the deadline day, once per person", async () => {
    const jobId = await addJob({ expires: currentDay() });
    await apply(workers[0], jobId);
    await expect(apply(workers[0], jobId)).rejects.toMatchObject({
      message: "You have already applied to this job.",
    });
  });

  it("stores only one application when sent twice at once", async () => {
    const jobId = await addJob({ needed: 3 });
    const results = await Promise.allSettled([
      apply(workers[0], jobId),
      apply(workers[0], jobId),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await applications(jobId)).size).toBe(1);
  });
});

describe("deciding", () => {
  it("is final, and only accepting records a date", async () => {
    const jobId = await addJob({ needed: 3 });
    await apply(workers[0], jobId);
    await apply(workers[1], jobId);
    const before = await applications(jobId);

    await decide(before.get(workers[0])!.id, "rejected");
    await decide(before.get(workers[1])!.id, "accepted");
    for (const worker of [workers[0], workers[1]]) {
      await expect(
        decide(before.get(worker)!.id, "accepted")
      ).rejects.toMatchObject({ code: "CONFLICT" });
    }

    const after = await applications(jobId);
    expect(after.get(workers[0])).toMatchObject({
      status: "rejected",
      accepted_at: null,
    });
    expect(after.get(workers[1])!.accepted_at).not.toBeNull();
  });

  it("rejects the rest once the last position is filled", async () => {
    const jobId = await addJob({ needed: 2 });
    for (const worker of workers) await apply(worker, jobId);
    const list = await applications(jobId);

    await decide(list.get(workers[0])!.id, "accepted");
    expect((await applications(jobId)).get(workers[2])!.status).toBe("applied");
    const result = await decide(list.get(workers[1])!.id, "accepted");

    expect(result.message).toContain("1 pending application was rejected");
    expect((await applications(jobId)).get(workers[2])!.status).toBe(
      "rejected"
    );
    const detail = await callerFor(workers[2]).job.getOne({ jobId });
    expect(detail.closedReason).toBe("filled");
  });

  it("never exceeds the limit when two accepts race", async () => {
    const jobId = await addJob({ needed: 1 });
    await apply(workers[0], jobId);
    await apply(workers[1], jobId);
    const list = await applications(jobId);

    const results = await Promise.allSettled(
      [workers[0], workers[1]].map((worker) =>
        decide(list.get(worker)!.id, "accepted")
      )
    );

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const statuses = [...(await applications(jobId)).values()]
      .map((row) => row.status)
      .sort();
    expect(statuses).toEqual(["accepted", "rejected"]);
  });
});

describe("posting a job", () => {
  it("stores exactly the days that were sent", async () => {
    const { jobId } = await callerFor(owner).job.createJob({
      title: "Dated job",
      category: "Other",
      job_type: "One-time",
      short_description: "A short description",
      description: "A long enough description of the job.",
      location_type: "remote",
      start_date: "2999-03-01",
      end_date: "2999-03-02",
      expires_at: "2999-02-28",
      schedule: [{ day: "Monday", start_time: "09:00", end_time: "10:00" }],
      required_skills: [],
      experience_level: "Any Level",
      pay_amount: 10,
      pay_type: "Hourly",
      preferred_payment_method: "Cash",
      workers_needed: 1,
      is_visible: true,
      is_active: true,
    });
    const result = await pool.query(
      "select start_date::text, end_date::text, expires_at::text, latitude from job where id = $1",
      [jobId]
    );
    expect(result.rows[0]).toEqual({
      start_date: "2999-03-01",
      end_date: "2999-03-02",
      expires_at: "2999-02-28",
      latitude: null,
    });
  });
});

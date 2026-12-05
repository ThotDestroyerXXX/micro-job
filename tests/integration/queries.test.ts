import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string) =>
  createCaller({ userId, userRole: "user", isBanned: false });

// Pay far above any real job, so minPay isolates the jobs of this file
const BASE_PAY = 9_000_000;
const SKILL = "Itest Underwater Knitting";

const owner = randomUUID();
const viewer = randomUUID();
const other = randomUUID();
const jobIds = Array.from({ length: 15 }, () => randomUUID());
let pool: Pool;

const list = (input: object = {}) =>
  callerFor(viewer).job.getAll({ minPay: BASE_PAY, ...input });

async function addApplication(jobId: string, userId: string, status: string) {
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, created_at)
     values ($1, $2, $3, $4, now(), now())`,
    [randomUUID(), jobId, userId, status]
  );
}

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  for (const [id, skills] of [
    [owner, []],
    [viewer, [{ name: SKILL.toUpperCase(), years: 1 }]],
    [other, []],
  ] as const) {
    await pool.query(
      `insert into "user" (id, name, email, email_verified, skills, created_at, updated_at)
       values ($1, 'Integration', $2, true, $3, now(), now())`,
      [id, testEmail("itest", id), JSON.stringify(skills)]
    );
  }
  // Job i: higher pay, later deadline and older posting as i grows
  for (const [i, id] of jobIds.entries()) {
    await pool.query(
      `insert into job (id, user_id, title, category, location_type, job_type, pay_amount, required_skills, workers_needed, is_visible, is_active, expires_at, created_at)
       values ($1, $2, $3, $4, $5, 'One-time', $6, $7, 2, true, true, current_date + $8::int, now() - ($8::int || ' minutes')::interval)`,
      [
        id,
        owner,
        `Query job ${i}`,
        i < 3 ? "Pet Care" : "Other",
        i < 5 ? "on-site" : "remote",
        BASE_PAY + i,
        JSON.stringify(i === 7 ? [SKILL, "Something else"] : []),
        i + 1,
      ]
    );
  }
  await addApplication(jobIds[0], viewer, "accepted");
  await addApplication(jobIds[0], other, "applied");
  await pool.query(
    `insert into user_availability (id, user_id, day_of_week, is_busy) values ($1, $2, 'Friday', false)`,
    [randomUUID(), other]
  );
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.end();
});

describe("public job list", () => {
  it("returns pages that do not overlap, with the real total", async () => {
    const first = await list();
    const second = await list({ cursor: first.nextCursor });

    expect(first.items).toHaveLength(12);
    expect(first.total).toBe(15);
    expect(first.nextCursor).toBe(12);
    expect(second.items).toHaveLength(3);
    expect(second.nextCursor).toBeNull();
    const ids = [...first.items, ...second.items].map((item) => item.job.id);
    expect(new Set(ids).size).toBe(15);
  });

  it("sorts in the database", async () => {
    const firstId = async (sort: string) =>
      (await list({ sort })).items[0].job.id;
    expect(await firstId("newest")).toBe(jobIds[0]);
    expect(await firstId("highest-pay")).toBe(jobIds[14]);
    expect(await firstId("deadline")).toBe(jobIds[0]);
  });

  it("filters in the database", async () => {
    expect((await list({ category: "Pet Care" })).total).toBe(3);
    expect((await list({ locationType: "on-site" })).total).toBe(5);
    expect((await list({ jobType: "Recurring" })).total).toBe(0);
    expect((await list({ maxPay: BASE_PAY + 1 })).total).toBe(2);
  });
});

describe("combined counts", () => {
  it("describe one job", async () => {
    const detail = await callerFor(viewer).job.getOne({ jobId: jobIds[0] });
    expect(detail).toMatchObject({
      applicationCount: 2,
      applicationStatus: "accepted",
      isSaved: false,
      closedReason: null,
      user: { totalPostedJobs: 15, completedCount: 0 },
    });
  });

  it("summarise the owner's jobs", async () => {
    const { jobs, summary } = await callerFor(owner).job.getOwnJobs();
    expect(jobs.find((job) => job.id === jobIds[0])).toMatchObject({
      applicationCount: 2,
      acceptedCount: 1,
      pendingCount: 1,
    });
    expect(summary).toEqual({
      totalJobs: 15,
      activeJobs: 15,
      expiredJobs: 0,
      totalApplicants: 2,
      pendingReview: 1,
    });
  });

  it("attach each applicant's own availability", async () => {
    const { applications } = await callerFor(owner).job.getOwnJob({
      jobId: jobIds[0],
    });
    const availability = Object.fromEntries(
      applications.map((a) => [a.user.id, a.user.availability])
    );
    expect(availability[viewer]).toEqual([]);
    expect(availability[other]).toEqual([
      { day_of_week: "Friday", isBusy: false },
    ]);
  });
});

describe("saving and recommendations", () => {
  it("report the saved state", async () => {
    const toggle = () =>
      callerFor(viewer).job.toogleSaveJob({ jobId: jobIds[1] });
    expect((await toggle()).saved).toBe(true);
    expect(
      (await list()).items.find((item) => item.job.id === jobIds[1])!.isSaved
    ).toBe(true);
    expect((await toggle()).saved).toBe(false);
  });

  it("rank open jobs by matching skills, ignoring letter case", async () => {
    const data = await callerFor(viewer).dashboard.getDashboardData();
    expect(data.recommended.jobs).toHaveLength(3);
    expect(data.recommended.jobs[0]).toMatchObject({
      job: { id: jobIds[7] },
      matchPercent: 50,
    });
    // The viewer has applied to the first job, so it is not suggested
    expect(data.recommended.jobs.map((item) => item.job.id)).not.toContain(
      jobIds[0]
    );
    const dashboard = callerFor(viewer).dashboard;
    expect((await dashboard.upcoming()).items).toHaveLength(1);
    // The accepted application is listed there, not repeated here
    expect((await dashboard.recentActivity()).items).toHaveLength(0);
  });
});

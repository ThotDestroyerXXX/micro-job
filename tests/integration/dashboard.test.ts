import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

vi.mock("@/lib/send-email", () => ({ sendEmail: vi.fn() }));

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string) =>
  createCaller({
    userId,
    userRole: "user",
    isBanned: false,
    emailVerified: true,
  });

let pool: Pool;

async function person(name: string) {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, $2, $3, true, now(), now())`,
    [id, name, testEmail("itest", id)]
  );
  return id;
}

async function addJob(
  owner: string,
  title: string,
  { start = 3, end = 4, expires = 30 } = {}
) {
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, workers_needed,
                      start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, 'remote', 50, 'Fixed Price', 2, current_date + $4::int, current_date + $5::int,
             true, true, current_date + $6::int, now())`,
    [id, owner, title, start, end, expires]
  );
  return id;
}

async function addApplication(
  jobId: string,
  worker: string,
  status: "applied" | "accepted" | "completed" = "applied"
) {
  const id = randomUUID();
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, completed_at, created_at)
     values ($1, $2, $3, $4::application_status, now(),
             case when $4 <> 'applied' then now() end,
             case when $4 = 'completed' then (now() at time zone 'utc') end, now())`,
    [id, jobId, worker, status]
  );
  return id;
}

const needs = async (userId: string) =>
  (await callerFor(userId).dashboard.needsAction()).items;

const summary = async (userId: string) =>
  (await needs(userId)).map((item) => `${item.kind}: ${item.title}`);

let employer: string;
let worker: string;
let stranger: string;
const jobs: Record<string, string> = {};
const applications: Record<string, string> = {};

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  employer = await person("Dana Boss");
  worker = await person("Wira Hand");
  stranger = await person("Sam Nobody");

  jobs.waiting = await addJob(employer, "Waiting");
  applications.waiting = await addApplication(jobs.waiting, worker);

  jobs.asked = await addJob(employer, "Asked", { start: -2, end: -1 });
  applications.asked = await addApplication(jobs.asked, worker, "accepted");
  await pool.query(
    `update job_application set completion_requested_by = 'worker',
            completion_requested_at = now() at time zone 'utc', completion_amount = 50
      where id = $1`,
    [applications.asked]
  );

  jobs.over = await addJob(employer, "Over", {
    start: -6,
    end: -5,
    expires: -7,
  });
  applications.over = await addApplication(jobs.over, worker, "accepted");

  jobs.done = await addJob(employer, "Done", {
    start: -9,
    end: -8,
    expires: -10,
  });
  applications.done = await addApplication(jobs.done, worker, "completed");

  jobs.ahead = await addJob(employer, "Ahead");
  applications.ahead = await addApplication(jobs.ahead, worker, "accepted");

  await pool.query(
    `insert into message (id, application_id, sender_id, body, created_at)
     values ($1, $2, $3, 'Shall I bring a ladder?', now())`,
    [randomUUID(), applications.ahead, worker]
  );
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.end();
});

describe("what needs a member", () => {
  it("lists the worker's side", async () => {
    expect(await summary(worker)).toEqual([
      "finish: Over",
      "review: Done",
      "payment: Done",
    ]);
  });

  it("lists the employer's side", async () => {
    expect(await summary(employer)).toEqual([
      "confirm: Asked",
      "applicants: Waiting",
      "message: Ahead",
      "finish: Over",
      "review: Done",
    ]);
    const [confirm] = await needs(employer);
    expect(confirm).toMatchObject({ other: "Wira Hand", amount: 50 });
  });

  it("is empty for anyone else", async () => {
    expect(await needs(stranger)).toEqual([]);
  });

  it("drops an entry once it is dealt with", async () => {
    await callerFor(employer).application.confirmCompletion({
      applicationId: applications.asked,
    });
    const left = await summary(employer);
    expect(left).not.toContain("confirm: Asked");
    expect(left).toContain("review: Asked");
    expect(await summary(worker)).toContain("payment: Asked");
  });

  it("leaves out applicants of hidden and deleted jobs", async () => {
    for (const column of ["hidden_at", "deleted_at"]) {
      await pool.query(`update job set ${column} = now() where id = $1`, [
        jobs.waiting,
      ]);
      expect(await summary(employer)).not.toContain("applicants: Waiting");
      await pool.query(`update job set ${column} = null where id = $1`, [
        jobs.waiting,
      ]);
    }
  });
});

describe("the dashboard's lists", () => {
  it("show accepted work as upcoming, with its days", async () => {
    const { items, workDates } = await callerFor(worker).dashboard.upcoming();
    expect(items.map((item) => item.job.title)).toEqual(["Ahead", "Over"]);
    expect(items[0].next.date).not.toBeNull();
    expect(items[1].next.date).toBeNull();
    // Two days of each
    expect(workDates).toHaveLength(4);
  });

  it("keep accepted work out of the applications", async () => {
    const { items } = await callerFor(worker).dashboard.recentActivity();
    const statuses = items.map((item) => item.job_application.status);
    expect(statuses).toContain("applied");
    expect(statuses).not.toContain("accepted");
  });

  it("show the posted jobs still to look after", async () => {
    const { items } = await callerFor(employer).dashboard.postedJobs();
    // "Done" is finished and closed to applications; waiting people come first
    expect(items.map((item) => item.title)).not.toContain("Done");
    expect(items.map((item) => item.title).sort()).toEqual([
      "Ahead",
      "Asked",
      "Over",
      "Waiting",
    ]);
    expect(items[0]).toMatchObject({
      title: "Waiting",
      pending: 1,
      filled: 0,
      workersNeeded: 2,
      status: "active",
      hidden: false,
    });
    expect((await callerFor(worker).dashboard.postedJobs()).items).toEqual([]);
  });

  it("know who is new", async () => {
    const isNew = async (userId: string) =>
      (await callerFor(userId).dashboard.getDashboardData()).isNew;
    expect(await isNew(stranger)).toBe(true);
    expect(await isNew(worker)).toBe(false);
    expect(await isNew(employer)).toBe(false);
  });
});

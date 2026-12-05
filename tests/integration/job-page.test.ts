import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

vi.mock("@/lib/send-email", () => ({ sendEmail: vi.fn() }));

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string | null) =>
  createCaller({
    userId,
    userRole: userId && "user",
    isBanned: false,
    emailVerified: !!userId,
  });

let pool: Pool;
let employer: string;
let reader: string;
const jobs: Record<string, string> = {};

async function person() {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Page Tester', $2, true, now(), now())`,
    [id, testEmail("itest", id)]
  );
  return id;
}

/** Newer the smaller `age` is. `change` is a part of an update statement. */
async function addJob(key: string, age: number, change?: string) {
  const id = randomUUID();
  jobs[key] = id;
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, workers_needed,
                      start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, 'remote', 50, 'Fixed Price', 1, current_date + 1, current_date + 2,
             true, true, current_date + 30, now() - make_interval(mins => $4))`,
    [id, employer, key, age]
  );
  if (change) await pool.query(`update job set ${change} where id = $1`, [id]);
}

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  employer = await person();
  reader = await person();
  await addJob("current", 0);
  await addJob("private", 1, "is_visible = false");
  await addJob("hidden", 2, "hidden_at = now()");
  await addJob("deleted", 3, "deleted_at = now()");
  await addJob("closed", 4, "is_active = false");
  await addJob("expired", 5, "expires_at = current_date - 3");
  await addJob("full", 6);
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, created_at)
     values ($1, $2, $3, 'accepted', now(), now(), now())`,
    [randomUUID(), jobs.full, await person()]
  );
  for (const [key, age] of [
    ["first", 10],
    ["second", 11],
    ["third", 12],
    ["fourth", 13],
  ] as const) {
    await addJob(key, age);
  }
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.end();
});

const more = async (viewer: string | null, key = "current") =>
  (await callerFor(viewer).job.moreFromEmployer({ jobId: jobs[key] })).map(
    (job) => job.title
  );

describe("other open jobs of an employer", () => {
  it("are the newest three that anyone could apply to", async () => {
    expect(await more(null)).toEqual(["first", "second", "third"]);
    expect(await more(reader, "first")).toEqual(["current", "second", "third"]);
  });

  it("say nothing for a job the viewer may not open", async () => {
    for (const key of ["private", "hidden", "deleted"]) {
      expect(await more(reader, key), key).toEqual([]);
    }
  });

  it("are withheld between people who block each other", async () => {
    await callerFor(employer).block.add({ userId: reader });
    expect(await more(reader)).toEqual([]);
    expect(await more(null)).toHaveLength(3);
  });
});

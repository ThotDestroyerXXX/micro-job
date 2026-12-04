import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string) =>
  createCaller({ userId, userRole: "user", isBanned: false });

const owner = randomUUID();
const worker = randomUUID();
const stranger = randomUUID();
const jobId = randomUUID();
const applicationId = randomUUID();
let pool: Pool;

async function addUser(id: string) {
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Integration', $2, true, now(), now())`,
    [id, testEmail("itest", id)]
  );
}

const applicationStatus = async () =>
  (
    await pool.query("select status from job_application where id = $1", [
      applicationId,
    ])
  ).rows[0].status;

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  await Promise.all([owner, worker, stranger].map(addUser));
  await pool.query(
    `insert into job (id, user_id, title, workers_needed, expires_at, created_at)
     values ($1, $2, 'Integration job', 1, current_date + 30, now())`,
    [jobId, owner]
  );
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, created_at)
     values ($1, $2, $3, 'applied', now(), now())`,
    [applicationId, jobId, worker]
  );
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.end();
});

describe("updateApplicationStatus", () => {
  it("refuses users who do not own the job", async () => {
    for (const userId of [worker, stranger]) {
      await expect(
        callerFor(userId).job.updateApplicationStatus({
          applicationId,
          newStatus: "accepted",
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    expect(await applicationStatus()).toBe("applied");
  });

  it("lets the job owner decide", async () => {
    await callerFor(owner).job.updateApplicationStatus({
      applicationId,
      newStatus: "accepted",
    });
    expect(await applicationStatus()).toBe("accepted");
  });
});

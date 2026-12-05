import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as dailyJob } from "@/app/api/cron/daily/route";
import { sendEmail } from "@/lib/send-email";
import { findEditableJob } from "@/modules/job/server/manage";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

vi.mock("@/lib/send-email", () => ({ sendEmail: vi.fn() }));

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string, emailVerified = true) =>
  createCaller({ userId, userRole: "user", isBanned: false, emailVerified });

const coverLetter = "I have done this kind of work many times.";
const reason = "Something came up that day";
const text = "Careful, friendly and on time.";

let pool: Pool;
const people: string[] = [];

/** Each test works with people of its own, so that their records start empty. */
async function person() {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Lifecycle Tester', $2, true, now(), now())`,
    [id, testEmail("itest", id)]
  );
  people.push(id);
  return id;
}

async function addJob(
  owner: string,
  options: {
    needed?: number;
    payType?: string;
    pay?: number;
    /** Days from today */
    start?: number;
    end?: number;
  } = {}
) {
  const {
    needed = 1,
    payType = "Fixed Price",
    pay = 80,
    start = -1,
    end = 1,
  } = options;
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, workers_needed,
                      start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, 'Lifecycle job', 'remote', $3, $4, $5,
             current_date + $6::int, current_date + $7::int, true, true, current_date + 30, now())`,
    [id, owner, pay, payType, needed, start, end]
  );
  return id;
}

async function applicationRow(jobId: string, workerId: string) {
  const result = await pool.query(
    "select * from job_application where job_id = $1 and user_id = $2",
    [jobId, workerId]
  );
  return result.rows[0];
}

async function apply(jobId: string, workerId: string) {
  await callerFor(workerId).job.applyToJob({ jobId, coverLetter });
  return (await applicationRow(jobId, workerId)).id as string;
}

async function hire(jobId: string, workerId: string, owner: string) {
  const applicationId = await apply(jobId, workerId);
  await callerFor(owner).job.updateApplicationStatus({
    applicationId,
    newStatus: "accepted",
  });
  return applicationId;
}

/** An accepted piece of work between two new people. */
async function engagement(options: Parameters<typeof addJob>[1] = {}) {
  const [owner, worker] = [await person(), await person()];
  const jobId = await addJob(owner, options);
  const applicationId = await hire(jobId, worker, owner);
  return { owner, worker, jobId, applicationId };
}

async function completed(options: Parameters<typeof addJob>[1] = {}) {
  const work = await engagement(options);
  await callerFor(work.worker).application.requestCompletion({
    applicationId: work.applicationId,
  });
  await callerFor(work.owner).application.confirmCompletion({
    applicationId: work.applicationId,
  });
  return work;
}

const age = (column: string, applicationId: string, days: number) =>
  pool.query(
    `update job_application set ${column} = (now() at time zone 'utc') - make_interval(days => $2) where id = $1`,
    [applicationId, days]
  );

const typesFor = async (userId: string) =>
  (await callerFor(userId).notification.list()).items.map((item) => item.type);

const mine = async (userId: string, applicationId: string) =>
  (await callerFor(userId).application.mine()).items.find(
    (item) => item.application.id === applicationId
  )!;

const runDailyJob = (authorization?: string) =>
  dailyJob(
    new Request("http://localhost/api/cron/daily", {
      headers: authorization ? { authorization } : {},
    })
  );

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.end();
});

const conflict = { code: "CONFLICT" };
const notFound = { code: "NOT_FOUND" };

describe("withdrawing", () => {
  it("takes a pending application back, and allows sending it again", async () => {
    const [owner, worker] = [await person(), await person()];
    const jobId = await addJob(owner);
    const applicationId = await apply(jobId, worker);
    await callerFor(worker).application.withdraw({ applicationId });

    const detail = await callerFor(worker).job.getOne({ jobId });
    expect(detail).toMatchObject({
      applicationStatus: "withdrawn",
      applicationCount: 0,
    });
    const own = await callerFor(owner).job.getOwnJob({ jobId });
    expect(own.applications).toEqual([]);
    expect(await typesFor(owner)).toContain("application_withdrawn");

    expect(await apply(jobId, worker)).toBe(applicationId);
    expect((await applicationRow(jobId, worker)).status).toBe("applied");
  });

  it("is only for the applicant, and only while pending", async () => {
    const { owner, worker, applicationId } = await engagement();
    await expect(
      callerFor(owner).application.withdraw({ applicationId })
    ).rejects.toMatchObject(notFound);
    await expect(
      callerFor(worker).application.withdraw({ applicationId })
    ).rejects.toMatchObject(conflict);
  });
});

describe("strangers", () => {
  it("cannot touch someone else's work", async () => {
    const { applicationId } = await engagement();
    const intruder = callerFor(await person()).application;
    for (const attempt of [
      () => intruder.cancel({ applicationId, reason }),
      () => intruder.requestCompletion({ applicationId }),
      () => intruder.review({ applicationId, rating: 1, text }),
      () => intruder.setPaymentReceived({ applicationId, received: true }),
    ]) {
      await expect(attempt()).rejects.toMatchObject(notFound);
    }
  });
});

describe("cancelling", () => {
  it("opens the position again and brings back those turned away", async () => {
    const [owner, first, second] = [
      await person(),
      await person(),
      await person(),
    ];
    const jobId = await addJob(owner);
    const applicationId = await apply(jobId, first);
    await apply(jobId, second);
    await callerFor(owner).job.updateApplicationStatus({
      applicationId,
      newStatus: "accepted",
    });
    expect((await applicationRow(jobId, second)).status).toBe("rejected");

    await callerFor(first).application.cancel({ applicationId, reason });

    expect((await applicationRow(jobId, second)).status).toBe("applied");
    expect(await typesFor(second)).toContain("application_restored");
    expect(await typesFor(owner)).toContain("application_cancelled");
    await vi.waitFor(() =>
      expect(
        vi.mocked(sendEmail).mock.calls.map(([mail]) => mail.to)
      ).toContain(testEmail("itest", owner))
    );
    await expect(apply(jobId, first)).rejects.toMatchObject({
      message: "You cannot apply again after a cancellation.",
    });
    // The worker cancelled, so it counts against the worker
    expect(
      (await callerFor(first).application.reputation()).worker.cancelled
    ).toBe(1);
    expect(
      (await callerFor(owner).application.reputation()).employer.cancelled
    ).toBe(0);
    // The address is no longer theirs to see
    expect(
      (await callerFor(first).job.getOne({ jobId })).exactLocation
    ).toBeNull();
  });

  it("can be done by the employer, which counts against the employer", async () => {
    const { owner, worker, jobId, applicationId } = await engagement();
    await callerFor(owner).application.cancel({ applicationId, reason });
    const detail = await callerFor(worker).job.getOne({ jobId });
    expect(detail.user.cancelledCount).toBe(1);
    expect((await mine(worker, applicationId)).engagement.cancellation).toEqual(
      { mine: false, byModerator: false, reason }
    );
  });

  it("unlocks the terms, but the job keeps its history", async () => {
    const { owner, jobId, applicationId } = await engagement();
    expect((await findEditableJob(jobId, owner))?.locked).toBe(true);
    await callerFor(owner).application.cancel({ applicationId, reason });
    expect((await findEditableJob(jobId, owner))?.locked).toBe(false);
    await expect(
      callerFor(owner).job.deleteJob({ jobId })
    ).rejects.toMatchObject(conflict);
  });

  it("needs a reason, and waits for an open completion request", async () => {
    const { owner, worker, applicationId } = await engagement();
    await expect(
      callerFor(owner).application.cancel({ applicationId, reason: "no" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await callerFor(worker).application.requestCompletion({ applicationId });
    await expect(
      callerFor(owner).application.cancel({ applicationId, reason })
    ).rejects.toMatchObject(conflict);
  });
});

describe("completion", () => {
  it("cannot be marked before the start date", async () => {
    const { worker, applicationId } = await engagement({ start: 5, end: 6 });
    await expect(
      callerFor(worker).application.requestCompletion({ applicationId })
    ).rejects.toMatchObject(conflict);
  });

  it("is asked by one side and confirmed by the other", async () => {
    const { owner, worker, jobId, applicationId } = await engagement({
      payType: "Hourly",
      pay: 12,
    });
    await expect(
      callerFor(worker).application.requestCompletion({ applicationId })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await callerFor(worker).application.requestCompletion({
      applicationId,
      hours: 2.5,
      // Ignored: hourly work is worked out from the hours
      amount: 9999,
    });
    await expect(
      callerFor(worker).application.confirmCompletion({ applicationId })
    ).rejects.toMatchObject(conflict);
    expect(await typesFor(owner)).toContain("completion_requested");

    await callerFor(owner).application.confirmCompletion({ applicationId });
    expect(await applicationRow(jobId, worker)).toMatchObject({
      status: "completed",
      completion_hours: "2.50",
      completion_amount: "30.00",
    });
    expect(await typesFor(worker)).toContain("completion_confirmed");
  });

  it("can be turned down with a reason, which clears the request", async () => {
    const { owner, worker, jobId, applicationId } = await engagement();
    await callerFor(owner).application.requestCompletion({ applicationId });
    await callerFor(worker).application.disputeCompletion({
      applicationId,
      reason,
    });
    expect(await applicationRow(jobId, worker)).toMatchObject({
      status: "accepted",
      completion_requested_at: null,
      completion_amount: null,
      dispute_reason: reason,
    });
    await callerFor(worker).application.requestCompletion({ applicationId });
  });

  it("stands by itself 7 days after the request and the end date", async () => {
    const early = await engagement({ start: -3, end: 20 });
    const over = await engagement({ start: -30, end: -20 });
    for (const { worker, applicationId } of [early, over]) {
      await callerFor(worker).application.requestCompletion({ applicationId });
      await age("completion_requested_at", applicationId, 8);
    }
    const status = async (work: typeof early) =>
      (await mine(work.worker, work.applicationId)).application.status;

    // The work has not ended yet, so the timer has not started
    expect(await status(early)).toBe("accepted");
    expect(await status(over)).toBe("completed");
    expect(await typesFor(over.owner)).toContain("work_completed");
    await expect(
      callerFor(over.owner).application.disputeCompletion({
        applicationId: over.applicationId,
        reason,
      })
    ).rejects.toMatchObject(conflict);
  });

  it("does not stand before 7 days", async () => {
    const { worker, applicationId } = await engagement({
      start: -30,
      end: -20,
    });
    await callerFor(worker).application.requestCompletion({ applicationId });
    await age("completion_requested_at", applicationId, 6);
    expect((await mine(worker, applicationId)).application.status).toBe(
      "accepted"
    );
  });
});

describe("reviews", () => {
  const secret = "Unrepeatable remark about this person";

  it("stay hidden from every answer until both are written", async () => {
    const { owner, worker, jobId, applicationId } = await completed();
    await callerFor(owner).application.review({
      applicationId,
      rating: 2,
      text: secret,
    });
    const workerSees = [
      await callerFor(worker).application.mine(),
      await callerFor(worker).dashboard.getDashboardData(),
      await callerFor(worker).dashboard.recentActivity(),
      await callerFor(worker).dashboard.upcoming(),
      await callerFor(worker).dashboard.needsAction(),
      await callerFor(worker).dashboard.postedJobs(),
      await callerFor(worker).user.reviews({ userId: worker }),
      await callerFor(worker).application.reputation(),
      await callerFor(worker).job.getOne({ jobId }),
      await callerFor(worker).notification.list(),
    ];
    expect(JSON.stringify(workerSees)).not.toContain(secret);
    expect(
      (await mine(worker, applicationId)).engagement.reviews
    ).toMatchObject({ theirsHidden: true, theirs: null });
    expect(await typesFor(worker)).toContain("review_received");

    await callerFor(worker).application.review({
      applicationId,
      rating: 5,
      text,
    });
    expect(
      (await mine(worker, applicationId)).engagement.reviews?.theirs
    ).toEqual({ rating: 2, text: secret });
    const ownerView = await callerFor(owner).job.getOwnJob({ jobId });
    expect(ownerView.applications[0].engagement.reviews?.theirs?.rating).toBe(
      5
    );
    // The employer's payload never carries the raw columns
    expect(ownerView.applications[0].application).not.toHaveProperty(
      "worker_review"
    );
  });

  it("rate people separately as workers and as employers", async () => {
    const { owner, worker, applicationId } = await completed();
    await callerFor(owner).application.review({
      applicationId,
      rating: 4,
      text,
    });
    await callerFor(worker).application.review({
      applicationId,
      rating: 3,
      text,
    });

    const forWorker = await callerFor(worker).application.reputation();
    expect(forWorker.worker).toMatchObject({
      rating: 4,
      reviews: 1,
      completed: 1,
      stars: [0, 1, 0, 0, 0],
    });
    expect(forWorker.employer).toMatchObject({ rating: null, reviews: 0 });
    expect(
      (await callerFor(owner).application.reputation()).employer
    ).toMatchObject({ rating: 3, reviews: 1, completed: 1 });

    const other = await addJob(owner);
    await apply(other, worker);
    const applicants = await callerFor(owner).job.getOwnJob({ jobId: other });
    expect(applicants.applications[0].user).toMatchObject({
      rating: 4,
      employerRating: null,
      reviewCount: 1,
      completedCount: 1,
    });
    const page = await callerFor(worker).job.getOne({ jobId: other });
    expect(page.user).toMatchObject({ employerRating: 3, reviewCount: 1 });
  });

  it("are written once, by verified people, about completed work", async () => {
    const open = await engagement();
    const review = { rating: 5, text };
    await expect(
      callerFor(open.owner).application.review({
        applicationId: open.applicationId,
        ...review,
      })
    ).rejects.toMatchObject(conflict);

    const { owner, applicationId } = await completed();
    await expect(
      callerFor(owner, false).application.review({ applicationId, ...review })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await callerFor(owner).application.review({ applicationId, ...review });
    await expect(
      callerFor(owner).application.review({ applicationId, ...review })
    ).rejects.toMatchObject(conflict);
  });

  it("appear alone after 14 days, when no more can be written", async () => {
    const { owner, worker, applicationId } = await completed();
    await callerFor(owner).application.review({
      applicationId,
      rating: 4,
      text,
    });
    expect(
      (await callerFor(worker).application.reputation()).worker.rating
    ).toBeNull();

    await age("completed_at", applicationId, 15);
    expect(
      (await callerFor(worker).application.reputation()).worker.rating
    ).toBe(4);
    await expect(
      callerFor(worker).application.review({ applicationId, rating: 1, text })
    ).rejects.toMatchObject(conflict);
  });
});

describe("earnings", () => {
  it("list completed work, and let the worker mark it paid", async () => {
    const { owner, worker, applicationId } = await completed({ pay: 80 });
    const earnings = () => callerFor(worker).application.earnings();
    expect((await earnings()).months).toMatchObject([
      { jobs: 1, total: 80, received: 0 },
    ]);
    await expect(
      callerFor(owner).application.setPaymentReceived({
        applicationId,
        received: true,
      })
    ).rejects.toMatchObject(notFound);
    await callerFor(worker).application.setPaymentReceived({
      applicationId,
      received: true,
    });
    expect((await earnings()).items[0]).toMatchObject({
      amount: 80,
      received: true,
    });
    expect((await callerFor(owner).application.earnings()).items).toEqual([]);
  });
});

describe("the daily job", () => {
  it("is closed to anyone without the secret", async () => {
    for (const header of [undefined, "Bearer wrong", "test-cron-secret"]) {
      expect((await runDailyJob(header)).status).toBe(401);
    }
  });

  it("settles what is due, once", async () => {
    const due = await engagement({ start: -30, end: -20 });
    await callerFor(due.worker).application.requestCompletion({
      applicationId: due.applicationId,
    });
    await age("completion_requested_at", due.applicationId, 9);
    const lone = await completed();
    await callerFor(lone.owner).application.review({
      applicationId: lone.applicationId,
      rating: 5,
      text,
    });
    await age("completed_at", lone.applicationId, 15);
    await pool.query(
      "insert into api_usage (key, count, window_start) values ('itest-old', 1, 1)"
    );

    const first = await (await runDailyJob("Bearer test-cron-secret")).json();
    expect(first.completed).toBeGreaterThanOrEqual(1);
    expect(first.announced).toBeGreaterThanOrEqual(1);
    expect((await applicationRow(due.jobId, due.worker)).status).toBe(
      "completed"
    );
    expect(await typesFor(lone.worker)).toContain("review_visible");
    const old = await pool.query(
      "select 1 from api_usage where key = 'itest-old'"
    );
    expect(old.rowCount).toBe(0);

    await runDailyJob("Bearer test-cron-secret");
    expect(
      (await typesFor(lone.worker)).filter((type) => type === "review_visible")
    ).toHaveLength(1);
  });
});

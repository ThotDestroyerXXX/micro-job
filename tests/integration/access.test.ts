import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB_CATEGORIES } from "@/db/enums";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string | null, isBanned = false) =>
  createCaller({
    userId,
    userRole: userId ? "user" : null,
    isBanned,
    emailVerified: !!userId,
  });
const guest = () => callerFor(null);

/** Every page of the public list. */
async function listAll(caller: ReturnType<typeof callerFor>) {
  const first = await caller.job.getAll({ limit: 50 });
  const items = [...first.items];
  let cursor = first.nextCursor;
  while (cursor !== null) {
    const page = await caller.job.getAll({ limit: 50, cursor });
    items.push(...page.items);
    cursor = page.nextCursor;
  }
  return items;
}

const PUBLIC_USER_KEYS = [
  "bio",
  "createdAt",
  "employerRating",
  "id",
  "image",
  "location",
  "name",
  "rating",
];

const owner = randomUUID();
const applicant = randomUUID();
const stranger = randomUUID();
const jobs = {
  open: randomUUID(),
  hidden: randomUUID(),
  expired: randomUUID(),
  inactive: randomUUID(),
  full: randomUUID(),
};
let pool: Pool;

async function addUser(id: string) {
  await pool.query(
    `insert into "user" (id, name, email, email_verified, phone_number, role, created_at, updated_at)
     values ($1, 'Integration', $2, true, $3, 'user', now(), now())`,
    [id, testEmail("itest", id), `+1${id.slice(0, 12)}`]
  );
}

async function addJob(
  id: string,
  options: { visible?: boolean; active?: boolean; days?: number } = {}
) {
  const { visible = true, active = true, days = 30 } = options;
  await pool.query(
    `insert into job (id, user_id, title, workers_needed, is_visible, is_active, expires_at, created_at)
     values ($1, $2, 'Access job', 1, $3, $4, current_date + $5::int, now())`,
    [id, owner, visible, active, days]
  );
}

async function addApplication(jobId: string, status: string) {
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, created_at)
     values ($1, $2, $3, $4, now(), now())`,
    [randomUUID(), jobId, applicant, status]
  );
}

const expectNoPrivateData = (value: unknown) => {
  const text = JSON.stringify(value);
  expect(text).not.toContain("@example.com");
  expect(text).not.toContain("phoneNumber");
  expect(text).not.toContain("banReason");
};

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  await Promise.all([owner, applicant, stranger].map(addUser));
  await addJob(jobs.open);
  await addJob(jobs.hidden, { visible: false });
  await addJob(jobs.expired, { days: -5 });
  await addJob(jobs.inactive, { active: false });
  await addJob(jobs.full);
  await addApplication(jobs.hidden, "applied");
  await addApplication(jobs.full, "accepted");
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.end();
});

describe("public browsing", () => {
  it("counts only the jobs a search would find, by category", async () => {
    const before = await guest().job.categoryCounts();
    expect(before.map((item) => item.category)).toEqual([...JOB_CATEGORIES]);

    const ids = {
      open: randomUUID(),
      private: randomUUID(),
      closed: randomUUID(),
      expired: randomUUID(),
      removed: randomUUID(),
      deleted: randomUUID(),
      full: randomUUID(),
    };
    await addJob(ids.open);
    await addJob(ids.private, { visible: false });
    await addJob(ids.closed, { active: false });
    await addJob(ids.expired, { days: -5 });
    await addJob(ids.removed);
    await addJob(ids.deleted);
    await addJob(ids.full);
    await addApplication(ids.full, "accepted");
    await pool.query("update job set category = 'Pet Care' where id = any($1)", [
      Object.values(ids),
    ]);
    await pool.query("update job set hidden_at = now() where id = $1", [
      ids.removed,
    ]);
    await pool.query("update job set deleted_at = now() where id = $1", [
      ids.deleted,
    ]);

    const after = await guest().job.categoryCounts();
    expect(after.map((item, index) => item.open - before[index].open)).toEqual(
      JOB_CATEGORIES.map((category) => (category === "Pet Care" ? 1 : 0))
    );
    await pool.query("delete from job where id = any($1)", [
      Object.values(ids),
    ]);
  });

  it("lists only open, visible, unfilled jobs", async () => {
    for (const caller of [guest(), callerFor(owner)]) {
      const listed = (await listAll(caller)).map((item) => item.job.id);
      expect(listed).toContain(jobs.open);
      for (const id of [jobs.hidden, jobs.expired, jobs.inactive, jobs.full]) {
        expect(listed).not.toContain(id);
      }
    }
  });

  it("never exposes private user data", async () => {
    const list = await listAll(guest());
    const mine = list.filter((item) => item.job.id === jobs.open);
    const detail = await guest().job.getOne({ jobId: jobs.open });
    const applicants = await callerFor(owner).job.getOwnJob({
      jobId: jobs.hidden,
    });

    expect(Object.keys(mine[0].user).sort()).toEqual(PUBLIC_USER_KEYS);
    expect(Object.keys(applicants.applications[0].user).sort()).toEqual(
      [
        ...PUBLIC_USER_KEYS,
        "availability",
        "cancelledCount",
        "completedCount",
        "isAcceptingJobs",
        "reviewCount",
        "skills",
      ].sort()
    );
    expectNoPrivateData([mine, detail, applicants]);
  });

  it("shows saved and applied flags only to their owner", async () => {
    await callerFor(stranger).job.toogleSaveJob({ jobId: jobs.open });
    const seenBy = async (userId: string | null) =>
      (await callerFor(userId).job.getOne({ jobId: jobs.open })).isSaved;

    expect(await seenBy(stranger)).toBe(true);
    expect(await seenBy(applicant)).toBe(false);
    expect(await seenBy(null)).toBe(false);
  });
});

describe("hidden jobs", () => {
  it("are visible to the owner and to applicants only", async () => {
    for (const userId of [owner, applicant]) {
      const detail = await callerFor(userId).job.getOne({ jobId: jobs.hidden });
      expect(detail.job.id).toBe(jobs.hidden);
    }
    for (const userId of [null, stranger]) {
      await expect(
        callerFor(userId).job.getOne({ jobId: jobs.hidden })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
  });

  it("cannot be saved or applied to by strangers", async () => {
    const caller = callerFor(stranger);
    await expect(
      caller.job.toogleSaveJob({ jobId: jobs.hidden })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      caller.job.applyToJob({
        jobId: jobs.hidden,
        coverLetter: "I would really like to do this job.",
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("protected procedures", () => {
  it("reject guests and suspended users", async () => {
    await expect(
      guest().profile.updateUserAvailability({
        dayOfWeek: "Monday",
        isBusy: false,
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(callerFor(owner, true).job.getOwnJobs()).rejects.toMatchObject(
      { code: "FORBIDDEN" }
    );
  });

  it("keep other owners out of an applicant list", async () => {
    await expect(
      callerFor(stranger).job.getOwnJob({ jobId: jobs.hidden })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("only read and write the caller's own availability", async () => {
    await callerFor(stranger).profile.updateUserAvailability({
      dayOfWeek: "Monday",
      isBusy: false,
    });
    await callerFor(stranger).profile.updateUserAvailability({
      dayOfWeek: "Monday",
      isBusy: true,
    });

    const own = await callerFor(stranger).profile.getUserAvailability();
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({ userId: stranger, isBusy: true });
    expect(await callerFor(owner).profile.getUserAvailability()).toEqual([]);
  });

  it("limit input sizes", async () => {
    await expect(
      callerFor(stranger).job.applyToJob({
        jobId: jobs.open,
        coverLetter: "too short",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      callerFor(stranger).profile.updateUserSkills({
        skills: Array.from({ length: 51 }, (_, i) => ({
          name: `skill ${i}`,
          years: 1,
        })),
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

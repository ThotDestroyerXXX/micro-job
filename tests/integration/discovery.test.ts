import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Day } from "@/db/enums";
import type { JobListInput } from "@/modules/job/config/job-list.config";
import { weekdayOf } from "@/modules/job/utils/availability";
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

// A spot in the open ocean, so that no other job is ever nearby
const here = { latitude: -30.5, longitude: -100.5 };
const SKILL = "Zephyrine Weaving";

const DAY = 86_400_000;
const date = (offset: number) =>
  new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
/** A Monday at least a week away. */
const monday = (() => {
  let offset = 7;
  while (weekdayOf(date(offset)) !== "Monday") offset++;
  return offset;
})();

let pool: Pool;
let employer: string;
/** Free on Mondays and Tuesdays, busy on Wednesdays, lives "here" */
let worker: string;
/** Never said when they are free, and has no place */
let newcomer: string;
const jobs: Record<string, string> = {};

async function person(
  options: { skill?: boolean; place?: boolean; days?: Day[]; busy?: Day[] } = {}
) {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, skills, latitude, longitude, created_at, updated_at)
     values ($1, 'Discovery Tester', $2, true, $3, $4, $5, now(), now())`,
    [
      id,
      testEmail("itest", id),
      JSON.stringify(options.skill ? [{ name: SKILL, years: 2 }] : []),
      options.place ? here.latitude : null,
      options.place ? here.longitude : null,
    ]
  );
  for (const [days, isBusy] of [
    [options.days ?? [], false],
    [options.busy ?? [], true],
  ] as const) {
    for (const day of days) {
      await pool.query(
        `insert into user_availability (id, user_id, day_of_week, is_busy) values ($1, $2, $3, $4)`,
        [randomUUID(), id, day, isBusy]
      );
    }
  }
  return id;
}

async function addJob(
  key: string,
  options: {
    level?: string;
    recurring?: Day[];
    start?: number;
    end?: number;
    /** Degrees north of "here"; omitted for remote work */
    north?: number;
    skill?: boolean;
    age?: number;
  }
) {
  const id = randomUUID();
  jobs[key] = id;
  const remote = options.north === undefined;
  await pool.query(
    `insert into job (id, user_id, title, location_type, latitude, longitude, experience_level, job_type, schedule,
                      required_skills, start_date, end_date, workers_needed, is_visible, is_active, expires_at, created_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 5, true, true, current_date + 60,
             now() - make_interval(mins => $13))`,
    [
      id,
      employer,
      `Quillon ${key}`,
      remote ? "remote" : "on-site",
      remote ? null : here.latitude + options.north!,
      remote ? null : here.longitude,
      options.level ?? null,
      options.recurring ? "Recurring" : "One-time",
      JSON.stringify(
        (options.recurring ?? []).map((day) => ({
          day,
          startTime: "09:00",
          endTime: "10:00",
        }))
      ),
      JSON.stringify(options.skill ? [SKILL] : []),
      date(options.start ?? monday),
      date(options.end ?? options.start ?? monday),
      options.age ?? 0,
    ]
  );
}

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  employer = await person();
  worker = await person({
    skill: true,
    place: true,
    days: ["Monday", "Tuesday"],
    busy: ["Wednesday"],
  });
  newcomer = await person({ skill: true });

  await addJob("monTue", {
    recurring: ["Monday", "Tuesday"],
    north: 0,
    skill: true,
    level: "Entry Level",
  });
  await addJob("monWed", {
    recurring: ["Monday", "Wednesday"],
    north: 0,
    level: "Intermediate",
  });
  // About 20 km away, on a single Monday
  await addJob("monday", { north: 0.18, level: "Expert" });
  // About 200 km away, all week
  await addJob("week", {
    north: 1.8,
    level: "Any Level",
    start: monday,
    end: monday + 6,
    skill: true,
  });
  await addJob("remoteTue", { start: monday + 1, skill: true });
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.end();
});

const search = async (viewer: string | null, input: Partial<JobListInput>) => {
  const result = await callerFor(viewer).job.getAll({
    q: "quillon",
    limit: 50,
    ...input,
  });
  const ids = result.items.map((item) => item.job.id);
  return Object.keys(jobs)
    .filter((key) => ids.includes(jobs[key]))
    .sort();
};
const ALL = ["monTue", "monWed", "monday", "remoteTue", "week"];

describe("the experience filter", () => {
  it("shows jobs asking that level or less, or none in particular", async () => {
    expect(await search(null, { level: "Entry Level" })).toEqual([
      "monTue",
      "remoteTue",
      "week",
    ]);
    expect(await search(null, { level: "Intermediate" })).toEqual([
      "monTue",
      "monWed",
      "remoteTue",
      "week",
    ]);
    expect(await search(null, { level: "Expert" })).toEqual(ALL);
  });
});

describe("the availability filter", () => {
  it("keeps jobs whose every day is free", async () => {
    expect(await search(worker, { fitsMe: true })).toEqual([
      "monTue",
      "monday",
      "remoteTue",
    ]);
  });

  it("works together with a keyword and a place", async () => {
    expect(
      await search(worker, { fitsMe: true, ...here, radiusKm: 50 })
    ).toEqual(["monTue", "monday"]);
  });

  it("is ignored for guests and for people who never said", async () => {
    expect(await search(null, { fitsMe: true })).toEqual(ALL);
    expect(await search(newcomer, { fitsMe: true })).toEqual(ALL);
  });

  it("matches nothing for someone busy all the time", async () => {
    const busy = await person({ busy: ["Monday"] });
    expect(await search(busy, { fitsMe: true })).toEqual([]);
  });
});

describe("recommended jobs", () => {
  const recommended = async (userId: string) => {
    const { recommended } =
      await callerFor(userId).dashboard.getDashboardData();
    return {
      paused: recommended.paused,
      jobs: recommended.jobs.map((item) => ({
        key: Object.keys(jobs).find((key) => jobs[key] === item.job.id),
        match: item.matchPercent,
        km: item.distanceKm === null ? null : Math.round(item.distanceKm),
      })),
    };
  };

  it("are nearby or remote, matches first, then free days, then distance", async () => {
    // "week" matches too, but is 200 km away. "monday" fits the free days, so
    // it fills the list before the closer "monWed"
    expect(await recommended(worker)).toEqual({
      paused: false,
      jobs: [
        { key: "monTue", match: 100, km: 0 },
        { key: "remoteTue", match: 100, km: null },
        { key: "monday", match: null, km: 20 },
      ],
    });
  });

  it("leave out anything already applied to, even if withdrawn", async () => {
    await callerFor(worker).job.applyToJob({
      jobId: jobs.monTue,
      coverLetter: "I have done this kind of work many times.",
    });
    const keys = async () =>
      (await recommended(worker)).jobs.map((item) => item.key);
    expect(await keys()).toEqual(["remoteTue", "monday", "monWed"]);

    const {
      items: [mine],
    } = await callerFor(worker).application.mine();
    await callerFor(worker).application.withdraw({
      applicationId: mine.application.id,
    });
    expect(await keys()).not.toContain("monTue");
  });

  it("are not limited by distance without a place", async () => {
    const result = await recommended(newcomer);
    expect(result.jobs.map((item) => item.key)).toContain("week");
    expect(result.jobs.every((item) => item.km === null)).toBe(true);
  });

  it("stop while someone is not taking work", async () => {
    const resting = await person({ skill: true });
    await callerFor(resting).profile.changeAccepting({
      isAcceptingJobs: false,
    });
    expect(await recommended(resting)).toEqual({ paused: true, jobs: [] });
  });
});

describe("what the job page tells a worker", () => {
  it("compares the job's days with their free days", async () => {
    const page = await callerFor(worker).job.getOne({ jobId: jobs.monWed });
    expect(page.viewer).toEqual({
      acceptingJobs: true,
      hasAvailability: true,
      fit: { free: 1, total: 2, fits: false },
    });
    const week = await callerFor(worker).job.getOne({ jobId: jobs.week });
    expect(week.viewer?.fit).toEqual({ free: 2, total: 7, fits: false });
  });

  it("says nothing to guests and owners, and little without availability", async () => {
    for (const viewer of [null, employer]) {
      const page = await callerFor(viewer).job.getOne({ jobId: jobs.monWed });
      expect(page.viewer).toBeNull();
    }
    const page = await callerFor(newcomer).job.getOne({ jobId: jobs.monWed });
    expect(page.viewer).toMatchObject({ hasAvailability: false, fit: null });
  });

  it("tells the employer whether an applicant is taking work", async () => {
    const resting = await person({ days: ["Monday"] });
    await callerFor(resting).job.applyToJob({
      jobId: jobs.monWed,
      coverLetter: "I have done this kind of work many times.",
    });
    await callerFor(resting).profile.changeAccepting({
      isAcceptingJobs: false,
    });
    const own = await callerFor(employer).job.getOwnJob({ jobId: jobs.monWed });
    const applicant = own.applications.find((a) => a.user.id === resting)!;
    expect(applicant.user.isAcceptingJobs).toBe(false);
  });
});

describe("upcoming work", () => {
  it("is only accepted work, what comes next before what is over", async () => {
    const someone = await person();
    for (const [key, status] of [
      ["week", "accepted"],
      ["remoteTue", "applied"],
      ["monTue", "completed"],
      ["monday", "accepted"],
    ]) {
      await pool.query(
        `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, completed_at, created_at)
         values ($1, $2, $3, $4::application_status, now(), now(), case when $4 = 'completed' then now() end, now())`,
        [randomUUID(), jobs[key], someone, status]
      );
    }
    await pool.query(
      "update job set start_date = current_date - 3, end_date = current_date - 2 where id = $1",
      [jobs.monday]
    );
    const { items } = await callerFor(someone).dashboard.upcoming();
    expect(items.map((item) => item.job.id)).toEqual([jobs.week, jobs.monday]);
    expect(items[1].next.date).toBeNull();
  });
});

describe("working hours of a job that does not recur", () => {
  const posting = {
    title: "Quillon posting",
    category: "Pet Care" as const,
    job_type: "One-time" as const,
    short_description: "Walk a friendly dog",
    description: "Walk a friendly dog around the park for an hour.",
    location_type: "remote" as const,
    schedule: [
      { day: "Friday" as const, start_time: "09:00", end_time: "10:00" },
      { day: "Sunday" as const, start_time: "11:00", end_time: "12:00" },
    ],
    required_skills: [],
    experience_level: "Any Level" as const,
    pay_amount: 20,
    pay_type: "Hourly" as const,
    preferred_payment_method: "Cash" as const,
    workers_needed: 1,
    is_visible: true,
    is_active: true,
    start_date: date(monday),
    end_date: date(monday),
    expires_at: date(1),
  };
  const slots = async (jobId: string) =>
    (
      await pool.query("select schedule from job where id = $1", [jobId])
    ).rows[0].schedule.map((slot: { day: string }) => slot.day);

  it("are one set, on the weekday the work starts", async () => {
    const { jobId } = await callerFor(employer).job.createJob(posting);
    expect(await slots(jobId)).toEqual(["Monday"]);
  });

  it("keep every weekday when the job recurs", async () => {
    const { jobId } = await callerFor(employer).job.createJob({
      ...posting,
      job_type: "Recurring",
    });
    expect(await slots(jobId)).toEqual(["Friday", "Sunday"]);
  });
});

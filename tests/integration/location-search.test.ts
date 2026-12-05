import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobListInput } from "@/modules/job/config/job-list.config";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string | null) =>
  createCaller({
    userId,
    userRole: userId && "user",
    isBanned: false,
    emailVerified: !!userId,
  });

const owner = randomUUID();
const accepted = randomUUID();
const applicant = randomUUID();
const stranger = randomUUID();

const near = randomUUID();
const farther = randomUUID();
const remote = randomUUID();
const unplaced = randomUUID();
const hidden = randomUUID();
const full = randomUUID();
const ours: string[] = [near, farther, remote, unplaced, hidden];

// A spot in the open ocean, so that no other job is ever nearby
const here = { latitude: -41.123456, longitude: -131.123456 };
const SECRET = "42 Quietbrook Lane";

let pool: Pool;

async function addUser(id: string) {
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, 'Integration', $2, true, now(), now())`,
    [id, testEmail("itest", id)]
  );
}

async function addJob(
  id: string,
  title: string,
  options: {
    type?: string;
    latitude?: number;
    longitude?: number;
    skills?: string[];
    visible?: boolean;
    workers?: number;
  } = {}
) {
  const type = options.type ?? "on-site";
  await pool.query(
    `insert into job (id, user_id, title, location_type, address, area, latitude, longitude,
                      required_skills, is_visible, is_active, workers_needed, pay_amount, expires_at, created_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, $11, 10, current_date + 30, now())`,
    [
      id,
      owner,
      title,
      type,
      type === "remote" ? null : SECRET,
      type === "remote" ? null : "Hidden Bay, Testville",
      options.latitude ?? null,
      options.longitude ?? null,
      JSON.stringify(options.skills ?? []),
      options.visible ?? true,
      options.workers ?? 5,
    ]
  );
}

async function addApplication(userId: string, jobId: string, status: string) {
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, created_at)
     values ($1, $2, $3, $4, now(), now())`,
    [randomUUID(), jobId, userId, status]
  );
}

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
  await Promise.all([owner, accepted, applicant, stranger].map(addUser));
  await addJob(near, "Vexmoor lawnmowing", {
    ...here,
    skills: ["Quillwork"],
  });
  // About 30 km north
  await addJob(farther, "Vexmoor windows", {
    latitude: -40.85,
    longitude: here.longitude,
  });
  await addJob(remote, "Vexmoor typing", { type: "remote" });
  await addJob(unplaced, "Vexmoor painting");
  await addJob(hidden, "Vexmoor secretjob", { ...here, visible: false });
  await addJob(full, "Brimstead filled", { workers: 1 });
  await addApplication(accepted, full, "accepted");
  await addApplication(accepted, near, "accepted");
  await addApplication(applicant, near, "applied");
});

afterAll(async () => {
  await removeTestData(pool, "itest");
  await pool.query("delete from api_usage where key like 'places:itest-%'");
  await pool.end();
});

describe("exact addresses", () => {
  const expectNoSecret = (data: unknown) => {
    const text = JSON.stringify(data);
    expect(text).not.toContain("Quietbrook");
    expect(text).not.toContain("123456");
  };

  it("are missing from lists for everyone", async () => {
    for (const viewer of [null, stranger, accepted, owner]) {
      const result = await callerFor(viewer).job.getAll({ q: "vexmoor" });
      expect(result.items.length).toBeGreaterThan(0);
      expectNoSecret(result);
      const found = result.items.find((item) => item.job.id === near)!;
      expect(found.job).not.toHaveProperty("address");
      expect(found.job).not.toHaveProperty("latitude");
      expect(found.job).toMatchObject({
        area: "Hidden Bay, Testville",
        approxLatitude: -41.12,
        approxLongitude: -131.12,
      });
    }
  });

  it("are not shown on the job page to the public or to applicants", async () => {
    for (const viewer of [null, stranger, applicant]) {
      const result = await callerFor(viewer).job.getOne({ jobId: near });
      expect(result.exactLocation).toBeNull();
      expectNoSecret(result);
    }
  });

  it("are shown to the owner and to accepted workers", async () => {
    for (const viewer of [owner, accepted]) {
      const result = await callerFor(viewer).job.getOne({ jobId: near });
      expect(result.exactLocation).toEqual({ address: SECRET, ...here });
    }
  });

  it("are missing from the saved list and the dashboard", async () => {
    const caller = callerFor(applicant);
    await caller.job.toogleSaveJob({ jobId: near });
    expectNoSecret(await caller.job.getSaved());
    expectNoSecret(await caller.dashboard.getDashboardData());
    expectNoSecret(await caller.dashboard.recentActivity());
    expectNoSecret(await caller.dashboard.upcoming());
    expectNoSecret(await caller.dashboard.needsAction());
    expectNoSecret(await caller.job.moreFromEmployer({ jobId: near }));
  });
});

describe("keyword search", () => {
  const find = async (q: string) => {
    const result = await callerFor(null).job.getAll({ q, limit: 50 });
    return result.items
      .map((item) => item.job.id)
      .filter((id) => ours.includes(id));
  };

  it("matches titles, forgiving typos", async () => {
    expect(await find("lawnmowing")).toEqual([near]);
    expect(await find("lawnmoing")).toEqual([near]);
  });

  it("matches skills and areas", async () => {
    expect(await find("quillwork")).toEqual([near]);
    expect(await find("vexmoor testville")).toHaveLength(3);
  });

  it("needs every word", async () => {
    expect(await find("vexmoor windows")).toEqual([farther]);
    expect(await find("vexmoor submarine")).toEqual([]);
  });

  it("does not match the street address", async () => {
    expect(await find("quietbrook")).toEqual([]);
  });

  it("treats wildcard characters as plain text", async () => {
    expect(await find("%%%")).toEqual([]);
  });
});

describe("searching by place", () => {
  const search = async (input: Partial<JobListInput>) => {
    const result = await callerFor(null).job.getAll({
      ...here,
      sort: "nearest",
      limit: 50,
      ...input,
    });
    return result.items.filter((item) => ours.includes(item.job.id));
  };
  const ids = async (input: Partial<JobListInput>) =>
    (await search(input)).map((item) => item.job.id);

  it("keeps to the radius", async () => {
    expect(await ids({ radiusKm: 5 })).toEqual([near]);
    expect(await ids({ radiusKm: 50 })).toEqual([near, farther]);
  });

  it("includes remote work only on request", async () => {
    expect(await ids({ radiusKm: 5, includeRemote: true })).toEqual([
      near,
      remote,
    ]);
  });

  it("orders by distance, with unplaced jobs last", async () => {
    const found = await search({});
    expect(found.map((item) => item.job.id)).toEqual([near, farther, unplaced]);
    const [first, second, last] = found.map((item) => item.distanceKm);
    expect(first).toBeCloseTo(0, 1);
    expect(second).toBeGreaterThan(25);
    expect(second).toBeLessThan(35);
    expect(last).toBeNull();
  });

  it("measures from rounded positions, so an address cannot be probed", async () => {
    const [a] = await search({ radiusKm: 5 });
    const [b] = await search({
      latitude: -41.1201,
      longitude: -131.1201,
      radiusKm: 5,
    });
    expect(a.distanceKm).toBe(b.distanceKm);
  });
});

describe("saved jobs", () => {
  it("keeps full jobs, saying why they are closed", async () => {
    const caller = callerFor(applicant);
    await caller.job.toogleSaveJob({ jobId: full });
    const saved = await caller.job.getSaved();
    expect(saved.items.map((item) => [item.job.id, item.closedReason])).toEqual(
      [
        [full, "filled"],
        [near, null],
      ]
    );
  });

  it("does not reveal hidden jobs", async () => {
    await pool.query(
      `insert into job_favorite (id, user_id, job_id, created_at) values ($1, $2, $3, now())`,
      [randomUUID(), stranger, hidden]
    );
    expect((await callerFor(stranger).job.getSaved()).items).toEqual([]);
  });
});

describe("posting with a place", () => {
  const day = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
  const posting = {
    title: "Vexmoor posting",
    category: "Pet Care" as const,
    job_type: "One-time" as const,
    short_description: "Walk a friendly dog",
    description: "Walk a friendly dog around the park for an hour.",
    schedule: [
      { day: "Monday" as const, start_time: "09:00", end_time: "17:00" },
    ] as [{ day: "Monday"; start_time: string; end_time: string }],
    required_skills: [],
    experience_level: "Any Level" as const,
    pay_amount: 20,
    pay_type: "Hourly" as const,
    preferred_payment_method: "Cash" as const,
    workers_needed: 1,
    is_visible: true,
    is_active: true,
    start_date: day,
    end_date: day,
    expires_at: day,
    address: SECRET,
    area: "Hidden Bay, Testville",
    ...here,
  };
  const stored = async (jobId: string) =>
    (
      await pool.query(
        "select address, area, latitude::float8, longitude::float8 from job where id = $1",
        [jobId]
      )
    ).rows[0];

  it("stores the picked place", async () => {
    const { jobId } = await callerFor(owner).job.createJob({
      ...posting,
      location_type: "on-site",
    });
    expect(await stored(jobId)).toEqual({
      address: SECRET,
      area: "Hidden Bay, Testville",
      ...here,
    });
  });

  it("stores no place for remote work", async () => {
    const { jobId } = await callerFor(owner).job.createJob({
      ...posting,
      location_type: "remote",
    });
    expect(await stored(jobId)).toEqual({
      address: null,
      area: null,
      latitude: null,
      longitude: null,
    });
  });
});

describe("address lookups", () => {
  it("are limited per visitor", async () => {
    const caller = createCaller({
      userId: `itest-${randomUUID()}`,
      userRole: "user",
      isBanned: false,
    });
    for (let lookup = 0; lookup < 40; lookup++) {
      await caller.location.search({ text: "Jalan" });
    }
    await expect(
      caller.location.search({ text: "Jalan" })
    ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("refuse very short searches", async () => {
    await expect(
      callerFor(null).location.search({ text: "ab" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

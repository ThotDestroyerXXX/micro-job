import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { destroyPhoto, signParams } from "@/modules/photo/server/cloudinary";
import {
  cleanUpUploads,
  deleteUnusedPhotos,
} from "@/modules/photo/server/photos";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/_app";
import { createTestPool, removeTestData, testEmail } from "../support/db";

vi.mock("@/lib/send-email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/modules/photo/server/cloudinary", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/modules/photo/server/cloudinary")>();
  return { ...original, destroyPhoto: vi.fn(original.destroyPhoto) };
});

const createCaller = createCallerFactory(appRouter);
const callerFor = (userId: string, role = "user") =>
  createCaller({
    userId,
    userRole: role,
    isBanned: false,
    emailVerified: true,
  });

let pool: Pool;
const keys: string[] = [];

async function person(name = "List Tester") {
  const id = randomUUID();
  await pool.query(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at)
     values ($1, $2, $3, true, now(), now())`,
    [id, name, testEmail("itest", id)]
  );
  return id;
}

/** `age` is in minutes, so that rows have an order of their own. */
async function addJob(owner: string, age = 0) {
  const id = randomUUID();
  await pool.query(
    `insert into job (id, user_id, title, location_type, pay_amount, pay_type, workers_needed,
                      start_date, end_date, is_visible, is_active, expires_at, created_at)
     values ($1, $2, 'Listed job', 'remote', 50, 'Fixed Price', 5, current_date, current_date + 1,
             true, true, current_date + 30, (now() at time zone 'utc') - make_interval(mins => $3))`,
    [id, owner, age]
  );
  return id;
}

async function addApplication(
  jobId: string,
  worker: string,
  status = "applied",
  age = 0
) {
  const id = randomUUID();
  await pool.query(
    `insert into job_application (id, job_id, user_id, status, applied_at, accepted_at, completed_at, created_at)
     values ($1, $2, $3, $4::application_status,
             (now() at time zone 'utc') - make_interval(mins => $5), now(),
             case when $4 = 'completed' then (now() at time zone 'utc') - make_interval(mins => $5) end, now())`,
    [id, jobId, worker, status, age]
  );
  return id;
}

const times = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Reads every page, and returns the keys in the order they came. */
async function readAll<Item>(
  load: (
    cursor: number | null
  ) => Promise<{ items: Item[]; nextCursor: number | null }>,
  keyOf: (item: Item) => string
) {
  const sizes: number[] = [];
  const found: string[] = [];
  let cursor: number | null = 0;
  while (cursor !== null) {
    const page: { items: Item[]; nextCursor: number | null } =
      await load(cursor);
    sizes.push(page.items.length);
    found.push(...page.items.map(keyOf));
    cursor = page.nextCursor;
  }
  return { sizes, found };
}

beforeAll(async () => {
  pool = createTestPool();
  await removeTestData(pool, "itest");
});

afterAll(async () => {
  await pool.query("delete from pending_upload where public_id = any($1)", [
    keys,
  ]);
  await removeTestData(pool, "itest");
  await pool.query("delete from api_usage where key like 'uploads%'");
  await pool.end();
});

describe("long lists", () => {
  it("page through notifications without repeats or gaps", async () => {
    const me = await person();
    for (const index of times(45)) {
      await pool.query(
        // Some arrive at the very same moment
        `insert into notification (id, user_id, type, title, body, link, created_at)
         values ($1, $2, 'job_changed', 'Note', 'Body', '/job', date_trunc('minute', now()) - make_interval(mins => $3))`,
        [randomUUID(), me, Math.floor(index / 3)]
      );
    }
    const { sizes, found } = await readAll(
      (cursor) => callerFor(me).notification.list({ cursor }),
      (item) => item.id
    );
    expect(sizes).toEqual([20, 20, 5]);
    expect(new Set(found).size).toBe(45);
  });

  it("page applications within a tab, and count them all", async () => {
    const [owner, worker] = [await person(), await person()];
    for (const index of times(23)) {
      await addApplication(
        await addJob(owner),
        worker,
        index < 2 ? "withdrawn" : "applied",
        index
      );
    }
    const mine = callerFor(worker).application;
    const first = await mine.mine();
    expect(first.counts).toEqual({
      all: 23,
      pending: 21,
      accepted: 0,
      completed: 0,
      closed: 2,
    });
    const all = await readAll(
      (cursor) => mine.mine({ cursor }),
      (item) => item.application.id
    );
    expect(all.sizes).toEqual([20, 3]);
    expect(new Set(all.found).size).toBe(23);
    const pending = await readAll(
      (cursor) => mine.mine({ tab: "pending", cursor }),
      (item) => item.application.status!
    );
    expect(pending.sizes).toEqual([20, 1]);
    expect(new Set(pending.found)).toEqual(new Set(["applied"]));
    expect((await mine.mine({ tab: "closed" })).items).toHaveLength(2);
  });

  it("page saved jobs and open jobs, and keep the dashboard short", async () => {
    const [owner, viewer] = [await person(), await person()];
    for (const index of times(22)) {
      const jobId = await addJob(owner, index);
      await callerFor(viewer).job.toogleSaveJob({ jobId });
      if (index < 7) await addApplication(jobId, viewer, "accepted", index);
    }
    const saved = await readAll(
      (cursor) => callerFor(viewer).job.getSaved({ cursor }),
      (item) => item.job.id
    );
    expect(saved.sizes).toEqual([20, 2]);
    expect(new Set(saved.found).size).toBe(22);

    const profile = await callerFor(viewer).user.profile({ userId: owner });
    expect(profile.openJobs).toHaveLength(20);
    const rest = await callerFor(viewer).user.openJobs({
      userId: owner,
      cursor: profile.moreOpenJobs,
    });
    expect(rest.items).toHaveLength(2);
    const open = [...profile.openJobs, ...rest.items];
    expect(new Set(open.map((item) => item.job.id)).size).toBe(22);
    // The viewer saved every one of them
    expect(open.every((item) => item.isSaved)).toBe(true);

    // The dashboard shows the first few and links to the rest
    const dashboard = callerFor(viewer).dashboard;
    expect((await dashboard.upcoming()).items).toHaveLength(5);
    for (const index of times(7)) {
      await addApplication(await addJob(owner, 100 + index), viewer);
    }
    expect((await dashboard.recentActivity()).items).toHaveLength(5);
  });

  it("count every review, not only those shown", async () => {
    const [worker, reader] = [await person(), await person()];
    const owner = await person("Rhea Reviewer");
    for (const index of times(13)) {
      const id = await addApplication(
        await addJob(owner),
        worker,
        "completed",
        index + 1
      );
      // Twelve can be read; the last is long past, with its review removed
      await pool.query(
        `update job_application set employer_rating = $2, employer_review = 'Good work',
                completed_at = completed_at - interval '30 days',
                employer_review_removed_at = case when $3 then now() end
          where id = $1`,
        [id, index < 8 ? 5 : 3, index === 12]
      );
    }
    const record = await callerFor(worker).application.reputation();
    expect(record.worker.reviews).toBe(12);
    expect(record.worker.stars).toEqual([8, 0, 4, 0, 0]);
    expect(record.reviews).toHaveLength(10);
    const more = await callerFor(reader).user.reviews({
      userId: worker,
      cursor: record.moreReviews,
    });
    expect(more.items).toHaveLength(2);
    expect(more.nextCursor).toBeNull();
    expect(more.items[0]).toMatchObject({ author: "Rhea Reviewer" });

    await pool.query('update "user" set banned = true where id = $1', [worker]);
    for (const hidden of [
      () => callerFor(reader).user.reviews({ userId: worker }),
      () => callerFor(reader).user.openJobs({ userId: worker }),
    ]) {
      await expect(hidden()).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
  });

  it("show earlier chat messages without losing new ones", async () => {
    const [owner, worker] = [await person(), await person()];
    const thread = await addApplication(await addJob(owner), worker);
    const add = (index: number, secondsAgo: number) =>
      pool.query(
        `insert into message (id, application_id, sender_id, body, created_at)
         values ($1, $2, $3, $4, date_trunc('second', now() at time zone 'utc') - make_interval(secs => $5))`,
        [
          `${thread}-${String(index).padStart(3, "0")}`,
          thread,
          worker,
          `line ${index}`,
          secondsAgo,
        ]
      );
    // Pairs share a moment, including across a page's edge
    for (const index of times(130)) {
      await add(index, 1000 - Math.floor((index + 1) / 2));
    }
    const chat = callerFor(owner).chat;
    const lines = async (since?: string) => {
      const shown = await chat.conversation({ applicationId: thread, since });
      return { bodies: shown.messages.map((m) => m.body), ...shown };
    };
    const range = (from: number, to: number) =>
      times(to - from).map((i) => `line ${from + i}`);

    const latest = await lines();
    expect(latest.bodies).toEqual(range(80, 130));
    const wider = await lines(latest.earlier!);
    expect(wider.bodies).toEqual(range(30, 130));
    const all = await lines(wider.earlier!);
    expect(all.bodies).toEqual(range(0, 130));
    expect(all.earlier).toBeNull();

    await add(130, 0);
    expect((await lines(latest.earlier!)).bodies).toEqual(range(30, 131));

    // A message of some other conversation is no way in
    const other = await addApplication(await addJob(owner), await person());
    const peek = await chat.conversation({
      applicationId: other,
      since: latest.earlier!,
    });
    expect(peek.messages).toEqual([]);
  });

  it("page the moderation log", async () => {
    const admin = await person();
    for (const index of times(23)) {
      await pool.query(
        `insert into admin_action (id, admin_id, action, target_id, summary, note, created_at)
         values ($1, $2, 'hide_job', 'x', 'Paged entry', 'note', (now() at time zone 'utc') - make_interval(mins => $3))`,
        [randomUUID(), admin, index]
      );
    }
    const first = await callerFor(admin, "admin").admin.log();
    expect(first.items).toHaveLength(20);
    const next = await callerFor(admin, "admin").admin.log({
      cursor: first.nextCursor,
    });
    expect(next.items.length).toBeGreaterThanOrEqual(3);
    const ids = [...first.items, ...next.items].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("abandoned uploads", () => {
  async function upload(userId: string, kind: "job" | "avatar" | "chat") {
    const ticket = await callerFor(userId).photo.createUpload({ kind });
    keys.push(ticket.publicId);
    return ticket.publicId;
  }
  const age = (publicId: string, hours: number) =>
    pool.query(
      "update pending_upload set created_at = (now() at time zone 'utc') - make_interval(hours => $2) where public_id = $1",
      [publicId, hours]
    );
  const recorded = async (publicId: string) =>
    (
      await pool.query("select * from pending_upload where public_id = $1", [
        publicId,
      ])
    ).rows[0];
  const destroyed = (publicId: string) =>
    vi.mocked(destroyPhoto).mock.calls.some(([name]) => name === publicId);

  it("are deleted after a day, but never a file in use", async () => {
    const [owner, worker] = [await person(), await person()];
    const jobId = await addJob(owner);
    const thread = await addApplication(jobId, worker);

    const abandoned = await upload(owner, "job");
    const recent = await upload(owner, "job");
    const onJob = await upload(owner, "job");
    const avatar = await upload(owner, "avatar");
    const inChat = await upload(worker, "chat");
    await pool.query(
      `insert into job_image (id, job_id, public_id, url, position, created_at)
       values ($1, $2, $3, 'https://res.cloudinary.com/fake-cloud/image/upload/v1/x', 0, now())`,
      [randomUUID(), jobId, onJob]
    );
    await pool.query('update "user" set image = $2 where id = $1', [
      owner,
      `https://res.cloudinary.com/fake-cloud/image/upload/v1/${avatar}`,
    ]);
    await callerFor(worker).chat.send({
      applicationId: thread,
      photo: {
        publicId: inChat,
        version: 1,
        signature: signParams(
          { public_id: inChat, version: "1" },
          "fake-secret"
        ),
      },
    });
    // Deleted from the chat, yet still what a moderator may need to see
    await pool.query(
      "update message set deleted_at = now() where photo_public_id = $1",
      [inChat]
    );
    for (const name of [abandoned, onJob, avatar, inChat]) await age(name, 25);
    await age(recent, 23);

    await cleanUpUploads();
    expect(destroyed(abandoned)).toBe(true);
    for (const kept of [recent, onJob, avatar, inChat]) {
      expect(destroyed(kept), kept).toBe(false);
    }
    expect(await recorded(recent)).toBeDefined();
    for (const done of [abandoned, onJob, avatar, inChat]) {
      expect(await recorded(done)).toBeUndefined();
    }
  });

  it("are tried again when deleting fails", async () => {
    const me = await person();
    const stubborn = await upload(me, "job");
    await age(stubborn, 25);
    vi.mocked(destroyPhoto).mockRejectedValueOnce(new Error("Cloudinary down"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await cleanUpUploads();
    expect((await recorded(stubborn)).last_tried_at).not.toBeNull();
    await cleanUpUploads();
    expect(await recorded(stubborn)).toBeUndefined();

    // A deletion that fails right away is noted for the daily job
    const removed = `microjob/dev/${me}/job-${randomUUID()}`;
    keys.push(removed);
    vi.mocked(destroyPhoto).mockRejectedValueOnce(new Error("Cloudinary down"));
    await deleteUnusedPhotos([removed]);
    expect(await recorded(removed)).toBeDefined();
    quiet.mockRestore();
  });
});

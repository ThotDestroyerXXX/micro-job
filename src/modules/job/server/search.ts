import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  lte,
  ne,
  or,
  sql,
  SQL,
  inArray,
  isNull,
} from "drizzle-orm";
import db from "@/db";
import { job, job_favorite, jobSearchDocument, user } from "@/db/schema";
import { publicJobColumns, publicUserColumns } from "@/db/selects";
import { Coordinates, roundCoordinate } from "@/lib/geo";
import type { Day } from "@/db/enums";
import type { JobListInput } from "../config/job-list.config";
import { freeDays, levelsUpTo } from "../utils/availability";
import { availabilityOf, fitsDays } from "./availability";
import { hasOpenPosition, isListed } from "./access";

type Executor = Pick<typeof db, "select">;

// How alike a word and the text must be to match despite a typo
const SIMILARITY_THRESHOLD = 0.45;
const MAX_WORDS = 6;

const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");

/** Every word must appear in the job, either exactly or nearly. */
function matchesKeywords(query: string) {
  const document = jobSearchDocument(job);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);

  return and(
    ...words
      .slice(0, MAX_WORDS)
      .map((word) =>
        or(
          sql`${document} ilike ${`%${escapeLike(word)}%`}`,
          sql`${word} <% ${document}`
        )
      )
  );
}

/** Titles count for more than the rest of the text. */
function relevance(query: string) {
  return sql`word_similarity(${query}, coalesce(${job.title}, '')) * 2
    + word_similarity(${query}, ${jobSearchDocument(job)}) desc`;
}

/**
 * Kilometres from a point to the job (haversine). Uses rounded coordinates, so
 * repeated searches cannot be used to pin down an exact address.
 */
export function kilometresFrom(near: Coordinates) {
  const latitude = roundCoordinate(near.latitude);
  const longitude = roundCoordinate(near.longitude);
  const jobLatitude = sql`round(${job.latitude}, 2)::float8`;
  const jobLongitude = sql`round(${job.longitude}, 2)::float8`;

  return sql<
    number | null
  >`case when ${job.location_type} = 'remote' then null else
    6371 * 2 * asin(sqrt(
      power(sin(radians(${jobLatitude} - ${latitude}::float8) / 2), 2) +
      cos(radians(${latitude}::float8)) * cos(radians(${jobLatitude})) *
      power(sin(radians(${jobLongitude} - ${longitude}::float8) / 2), 2)
    )) end`;
}

async function runSearch(
  executor: Executor,
  input: JobListInput,
  viewerId: string | null,
  /** Set when only jobs fitting these free days are wanted */
  free: Day[] | null
) {
  const { q, category, jobType, locationType, minPay, maxPay, limit } = input;
  const near =
    input.latitude !== undefined && input.longitude !== undefined
      ? { latitude: input.latitude, longitude: input.longitude }
      : null;
  const sort =
    input.sort === "nearest" && !near
      ? "newest"
      : input.sort === "relevance" && !q
        ? "newest"
        : input.sort;
  const distance = near
    ? kilometresFrom(near)
    : sql<number | null>`null::float8`;

  // Remote jobs have no distance: they join distance results only on request
  const remote = input.includeRemote
    ? eq(job.location_type, "remote")
    : undefined;
  let byDistance: SQL | undefined;
  if (near && locationType !== "remote") {
    if (input.radiusKm !== undefined) {
      byDistance = or(
        and(
          ne(job.location_type, "remote"),
          sql`${distance} <= ${input.radiusKm}`
        ),
        remote
      );
    } else if (sort === "nearest") {
      byDistance = or(ne(job.location_type, "remote"), remote);
    }
  }

  const matches = and(
    isListed(),
    hasOpenPosition,
    q ? matchesKeywords(q) : undefined,
    category && eq(job.category, category),
    jobType && eq(job.job_type, jobType),
    locationType && eq(job.location_type, locationType),
    minPay !== undefined ? gte(job.pay_amount, String(minPay)) : undefined,
    maxPay !== undefined ? lte(job.pay_amount, String(maxPay)) : undefined,
    byDistance,
    // A job asking for no particular level suits everyone
    input.level &&
      or(
        isNull(job.experience_level),
        inArray(job.experience_level, levelsUpTo(input.level))
      ),
    free ? fitsDays(free) : undefined
  );

  const order = {
    newest: desc(job.createdAt),
    relevance: q ? relevance(q) : desc(job.createdAt),
    nearest: sql`${distance} asc nulls last`,
    "highest-pay": sql`${job.pay_amount} desc nulls last`,
    deadline: asc(job.expires_at),
  }[sort];

  const offset = input.cursor ?? 0;
  // One after the other: a transaction has a single connection
  const rows = await executor
    .select({
      job: publicJobColumns,
      user: publicUserColumns,
      savedId: job_favorite.id,
      distanceKm: distance.mapWith(Number).as("distance_km"),
    })
    .from(job)
    .innerJoin(user, eq(job.userId, user.id))
    .leftJoin(
      job_favorite,
      and(
        eq(job_favorite.jobId, job.id),
        viewerId ? eq(job_favorite.userId, viewerId) : sql`false`
      )
    )
    .where(matches)
    // Newest, then the id, keep the order stable from one page to the next
    .orderBy(order, desc(job.createdAt), asc(job.id))
    .limit(limit)
    .offset(offset);
  const [{ total }] = await executor
    .select({ total: count() })
    .from(job)
    .where(matches);

  const nextOffset = offset + rows.length;
  return {
    items: rows.map(({ savedId, ...item }) => ({
      ...item,
      isSaved: !!savedId,
    })),
    total,
    nextCursor: rows.length > 0 && nextOffset < total ? nextOffset : null,
  };
}

/** The public job list: filtering, searching, sorting and paging. */
export async function searchJobs(input: JobListInput, viewerId: string | null) {
  // Ignored for guests and for people who never said when they are free
  const rows = input.fitsMe && viewerId ? await availabilityOf(viewerId) : [];
  const free = rows.length > 0 ? freeDays(rows) : null;
  if (!input.q) return runSearch(db, input, viewerId, free);

  // The typo threshold applies to this transaction only
  return db.transaction(async (tx) => {
    await tx.execute(
      sql.raw(
        `set local pg_trgm.word_similarity_threshold = ${SIMILARITY_THRESHOLD}`
      )
    );
    return runSearch(tx, input, viewerId, free);
  });
}

import { withinLimit } from "@/db/usage-limit";
import { baseProcedure, createTRPCRouter } from "@/trpc/init";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { GeocoderUnavailable, reverseGeocode, searchPlaces } from "./geocoder";
import { coordinatesSchema } from "../config/location.config";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

// Geoapify's free plan allows 3,000 lookups a day for the whole site
const DAILY_LIMIT = 2800;
const PER_VISITOR_PER_MINUTE = 40;

/** Rate limited, because guests may search too. */
const lookupProcedure = baseProcedure.use(async ({ ctx, next }) => {
  const visitor = ctx.userId ?? ctx.ip ?? "unknown";
  const today = new Date().toISOString().slice(0, 10);
  const allowed =
    (await withinLimit(`places:${visitor}`, {
      max: PER_VISITOR_PER_MINUTE,
      windowMs: MINUTE,
    })) &&
    (await withinLimit(`places-day:${today}`, {
      max: DAILY_LIMIT,
      windowMs: DAY,
    }));

  if (!allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many address lookups. Please try again shortly.",
    });
  }
  return next();
});

/** A missing key or an outage becomes `available: false`, not an error page. */
async function lookup(run: () => ReturnType<typeof searchPlaces>) {
  try {
    return { available: true, places: await run() };
  } catch (error) {
    console.error("Address lookup failed:", error);
    if (!(error instanceof GeocoderUnavailable)) {
      if ((error as Error).name !== "TimeoutError") throw error;
    }
    return { available: false, places: [] };
  }
}

export const locationRouter = createTRPCRouter({
  search: lookupProcedure
    .input(
      z.object({
        text: z.string().trim().min(3).max(100),
        near: coordinatesSchema.optional(),
      })
    )
    .query(({ input }) => lookup(() => searchPlaces(input.text, input.near))),

  /** The address at a position the visitor's device reported. */
  reverse: lookupProcedure
    .input(coordinatesSchema)
    .mutation(({ input }) => lookup(() => reverseGeocode(input))),
});

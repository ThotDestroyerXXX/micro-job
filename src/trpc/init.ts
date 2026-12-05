import { getSession } from "@/lib/session";
import { AGREE_FIRST, TERMS_VERSION } from "@/modules/legal/config/legal";
import { headers } from "next/headers";
import { initTRPC, TRPCError } from "@trpc/server";
import { cache } from "react";
import superjson from "superjson";

function isBanned(user?: {
  banned?: boolean | null;
  banExpires?: Date | null;
}) {
  if (!user?.banned) return false;
  return !user.banExpires || new Date(user.banExpires) > new Date();
}

/** Set by Vercel; used only to rate limit anonymous visitors. */
async function clientAddress() {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",")[0].trim() ?? null;
}

export const createTRPCContext = cache(async () => {
  const session = await getSession();

  return {
    userId: session?.user.id ?? null,
    userRole: session?.user.role ?? null,
    isBanned: isBanned(session?.user),
    emailVerified: session?.user.emailVerified ?? false,
    termsAccepted: session?.user.termsVersion === TERMS_VERSION,
    ip: await clientAddress(),
  };
});

type RequestContext = Awaited<ReturnType<typeof createTRPCContext>>;
export type Context = Omit<
  RequestContext,
  "ip" | "emailVerified" | "termsAccepted"
> & {
  ip?: string | null;
  emailVerified?: boolean;
  /** Always set for real requests */
  termsAccepted?: boolean;
};

// Avoid exporting the entire t-object
// since it's not very descriptive.
// For instance, the use of a t variable
// is common in i18n libraries.
const t = initTRPC.context<Context>().create({
  /**
   * @see https://trpc.io/docs/server/data-transformers
   */
  transformer: superjson,
});
// Base router and procedure helpers
export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;
export const baseProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(
  async function isAuthed(opts) {
    const { ctx } = opts;
    if (!ctx.userId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "You must be logged in to access this resource.",
      });
    }
    if (ctx.isBanned) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "This account has been suspended.",
      });
    }

    return opts.next({ ctx: { ...ctx, userId: ctx.userId } });
  }
);

/** For people whose email address is proven. */
export const provenProcedure = protectedProcedure.use(
  async function isVerified(opts) {
    if (!opts.ctx.emailVerified) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Verify your email address first.",
      });
    }
    return opts.next();
  }
);

/**
 * For actions that put something in front of other people: posting, applying,
 * messaging and reviewing. The current terms must have been agreed to.
 */
export const verifiedProcedure = provenProcedure.use(
  async function hasAgreed(opts) {
    if (opts.ctx.termsAccepted === false) {
      throw new TRPCError({ code: "FORBIDDEN", message: AGREE_FIRST });
    }
    return opts.next();
  }
);

/** For moderators. The role is read from the session, never from the request. */
export const adminProcedure = protectedProcedure.use(
  async function isAdmin(opts) {
    if (opts.ctx.userRole !== "admin") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Administrators only.",
      });
    }
    return opts.next();
  }
);

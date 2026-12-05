import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import db from "@/db"; // your drizzle instance
import { admin, emailOTP, username } from "better-auth/plugins";
import { sendEmail } from "@/lib/send-email";
import { EmailTemplate } from "@/components/email-template";
import { nextCookies } from "better-auth/next-js";
import { MUST_AGREE, TERMS_VERSION } from "@/modules/legal/config/legal";

// `input: false` means sign-up and update-user requests cannot set the field.
// These are only changed by the server (through tRPC, or not at all).
const readOnly = { required: false, input: false } as const;

const CODE_SUBJECTS = {
  verify: "Verify your email address",
  reset: "Reset your password",
  change: "Confirm your new email address",
};

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg", // or "mysql", "sqlite"
  }),
  emailAndPassword: {
    enabled: true,
    // Whoever knew the old password is signed out
    revokeSessionsOnPasswordReset: true,
  },
  // Moderation goes through our own procedures, which close open work and keep
  // a log. The plugin's HTTP routes would bypass both
  disabledPaths: [
    "/admin/ban-user",
    "/admin/create-user",
    "/admin/get-user",
    "/admin/has-permission",
    "/admin/impersonate-user",
    "/admin/list-user-sessions",
    "/admin/list-users",
    "/admin/remove-user",
    "/admin/revoke-user-session",
    "/admin/revoke-user-sessions",
    "/admin/set-role",
    "/admin/set-user-password",
    "/admin/stop-impersonating",
    "/admin/unban-user",
    "/admin/update-user",
    // Changing the address needs the password, which only our procedures ask
    "/email-otp/request-email-change",
    "/email-otp/change-email",
  ],
  emailVerification: {
    // Sends the code once, when the account is created
    sendOnSignUp: true,
  },
  // Enabled automatically in production
  rateLimit: {
    // Serverless instances do not share memory, so counters live in the database
    storage: "database",
    customRules: {
      "/get-session": false,
      "/sign-in/*": { window: 60, max: 5 },
      "/sign-up/*": { window: 60, max: 5 },
      "/email-otp/send-verification-otp": { window: 60, max: 3 },
      "/email-otp/verify-email": { window: 60, max: 5 },
      "/email-otp/request-password-reset": { window: 60, max: 3 },
      "/forget-password/email-otp": { window: 60, max: 3 },
      "/email-otp/reset-password": { window: 60, max: 5 },
      "/change-password": { window: 60, max: 5 },
    },
  },
  databaseHooks: {
    // Photos are set by our own server code, after Cloudinary has proven the
    // upload. The auth API would accept any address.
    user: {
      create: {
        // Nobody gets an account without agreeing to the terms in force
        before: async (data) => {
          const { termsVersion } = data as { termsVersion?: string };
          if (termsVersion !== TERMS_VERSION) {
            throw new APIError("BAD_REQUEST", { message: MUST_AGREE });
          }
          return {
            data: { ...data, image: null, termsAcceptedAt: new Date() },
          };
        },
      },
      update: {
        before: async (data) => {
          // Agreeing again goes through our own procedure, which notes when
          if ("termsVersion" in data) {
            throw new APIError("BAD_REQUEST", {
              message: "Agree to the terms with the button on the site.",
            });
          }
          if (data.image) {
            throw new APIError("BAD_REQUEST", {
              message: "Change your photo from the profile page.",
            });
          }
        },
      },
    },
  },
  user: {
    additionalFields: {
      bio: { type: "string", ...readOnly },
      location: { type: "string", ...readOnly },
      latitude: { type: "number", ...readOnly },
      longitude: { type: "number", ...readOnly },
      isAcceptingJobs: { type: "boolean", ...readOnly },
      skills: { type: "string[]", ...readOnly },
      // Never verified; changed through our own procedure
      phoneNumber: { type: "string", ...readOnly },
      // Sent when signing up; afterwards only the server changes it
      termsVersion: { type: "string", required: false },
      termsAcceptedAt: { type: "date", ...readOnly },
    },
  },
  plugins: [
    username(),
    emailOTP({
      overrideDefaultEmailVerification: true,
      // Accounts are only created through the registration form
      disableSignUp: true,
      changeEmail: { enabled: true },
      async sendVerificationOTP({ otp, email, type }) {
        const purpose =
          type === "forget-password"
            ? "reset"
            : type === "change-email"
              ? "change"
              : "verify";
        await sendEmail({
          to: email,
          subject: CODE_SUBJECTS[purpose],
          text: EmailTemplate({ otpCode: otp, purpose }),
        });
      },
    }),
    admin({
      bannedUserMessage:
        "This account has been suspended. Check your email for the reason and how to appeal.",
      defaultRole: "user",
    }),
    // Must stay last so cookies set by the plugins above are forwarded
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;

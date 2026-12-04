import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import db from "@/db"; // your drizzle instance
import { admin, emailOTP, phoneNumber, username } from "better-auth/plugins";
import { sendEmail } from "@/lib/send-email";
import { EmailTemplate } from "@/components/email-template";
import { nextCookies } from "better-auth/next-js";
import { ac, admin as administrator, user } from "@/lib/permission";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg", // or "mysql", "sqlite"
  }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      bio: {
        type: "string",
        required: false,
      },
      rating: {
        type: "number",
        required: false,
        default: 0,
        // Never accept a rating from sign-up or update-user requests
        input: false,
      },
      location: {
        type: "string",
        required: false,
      },
      latitude: {
        type: "number",
        required: false,
      },
      longitude: {
        type: "number",
        required: false,
      },
      isAcceptingJobs: {
        type: "boolean",
        required: false,
        default: true,
      },
      skills: {
        type: "string[]",
        required: false,
      },
    },
  },
  plugins: [
    username(),
    phoneNumber({
      sendOTP: async ({ phoneNumber, code }) => {},
    }),
    emailOTP({
      overrideDefaultEmailVerification: true,
      async sendVerificationOTP({ otp, email }) {
        await sendEmail({
          to: email,
          subject: "Verify your email address",
          text: EmailTemplate({
            otpCode: otp,
          }),
        });
      },
    }),
    admin({
      ac,
      roles: {
        admin: administrator,
        user: user,
      },
      defaultRole: "user",
    }),
    // Must stay last so cookies set by the plugins above are forwarded
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;

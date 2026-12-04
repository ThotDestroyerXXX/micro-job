import {
  adminClient,
  emailOTPClient,
  inferAdditionalFields,
  usernameClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ac, admin as administrator, user } from "@/lib/permission";
import type { auth } from "./auth";

// No baseURL: requests go to the same origin the app is served from
export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields<typeof auth>(),
    usernameClient(),
    emailOTPClient(),
    adminClient({
      ac,
      roles: {
        admin: administrator,
        user: user,
      },
    }),
  ],
});

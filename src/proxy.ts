import { type NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// A quick redirect for visitors without a session cookie. The pages and tRPC
// procedures still verify the session itself.
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/profile/:path*",
    "/saved",
    "/applications",
    "/earnings",
    "/messages/:path*",
    "/users/:path*",
    "/admin/:path*",
    "/job/create",
    "/job/:id/edit",
    "/job/manage-applications/:path*",
  ],
};

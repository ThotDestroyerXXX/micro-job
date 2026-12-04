/** Turns a Better Auth client error into text that can be shown to the user. */
export function authErrorMessage(error: { message?: string; status: number }) {
  if (error.status === 429) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  return error.message || "Something went wrong. Please try again.";
}

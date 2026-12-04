import { Pool } from "pg";
import { assertSafeDatabase } from "./test-env";

export function createTestPool(): Pool {
  assertSafeDatabase();
  return new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
}

/** Test accounts always use this shape so they can be removed reliably. */
export function testEmail(prefix: "e2e" | "itest", name: string): string {
  return `${prefix}-${name}@example.com`;
}

/** Jobs, applications, sessions and accounts are removed by cascade. */
export async function removeTestData(pool: Pool, prefix: "e2e" | "itest") {
  await pool.query('delete from "user" where email like $1', [
    `${prefix}-%@example.com`,
  ]);
  await pool.query("delete from verification where identifier like $1", [
    `email-verification-otp-${prefix}-%`,
  ]);
}

/** Browser tests all come from one address, so counters are reset between runs. */
export async function resetRateLimits(pool: Pool) {
  assertSafeDatabase();
  await pool.query("delete from rate_limit");
  await pool.query("delete from api_usage");
}

export async function latestEmailOtp(
  pool: Pool,
  email: string
): Promise<string> {
  const result = await pool.query<{ value: string }>(
    "select value from verification where identifier = $1 order by created_at desc limit 1",
    [`email-verification-otp-${email}`]
  );
  if (!result.rows[0]) throw new Error(`No OTP stored for ${email}`);
  return result.rows[0].value.split(":")[0];
}

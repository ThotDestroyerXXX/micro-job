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
  // The log outlives its moderator, so a test moderator's entries go first
  await pool.query(
    'delete from admin_action where admin_id in (select id from "user" where email like $1)',
    [`${prefix}-%@example.com`]
  );
  await pool.query('delete from "user" where email like $1', [
    `${prefix}-%@example.com`,
  ]);
  await pool.query(
    "delete from verification where identifier like $1 or identifier like $2",
    [`email-verification-otp-${prefix}-%`, `change-email-otp-%:${prefix}-%`]
  );
  await removeStaleModeratorNotes(pool);
  // Uploads of accounts that are gone; no file was really stored for them
  await pool.query(
    `delete from pending_upload p where p.user_id is not null
       and not exists (select 1 from "user" u where u.id = p.user_id)`
  );
  // Reminder records name a job or application, which are gone now
  await pool.query(
    `delete from sent_reminder s where not exists (
       select 1 from job where id = split_part(s.key, ':', 2)
       union all
       select 1 from job_application where id = split_part(s.key, ':', 2))`
  );
}

/**
 * A deleted account no longer has a test address, so a test that deletes one
 * remembers its id.
 */
export async function removeUsers(pool: Pool, ids: string[]) {
  await pool.query('delete from "user" where id = any($1)', [ids]);
}

/**
 * Reports and appeals made by tests also ring the bell of a real moderator in
 * this database. Their reports go with the test accounts; so must those notes.
 */
async function removeStaleModeratorNotes(pool: Pool) {
  await pool.query(
    `delete from notification n where n.type = 'report_filed'
       and not exists (select 1 from report r where n.link = '/admin?report=' || r.id)`
  );
  await pool.query(
    `delete from notification n where n.type = 'appeal_filed'
       and not exists (select 1 from appeal a where n.link = '/admin?tab=appeals&appeal=' || a.id)`
  );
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

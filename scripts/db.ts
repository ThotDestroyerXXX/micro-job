/**
 * Database migration helper.
 *
 *   pnpm db:baseline [--prod]  mark the baseline as applied on a database that
 *                              was originally created with `drizzle-kit push`
 *   pnpm db:migrate  [--prod]  apply pending migrations
 *
 *   pnpm db:check    [--prod]  list rows that would block the unique keys
 *   pnpm db:usernames [--prod] [--apply]
 *                              lowercase old usernames (dry run without --apply)
 *
 *   pnpm admin:grant <email> [--prod] [--revoke]
 *                              give or take away the administrator role
 *
 * `--prod` reads DATABASE_URL from `.env.prod` instead of `.env`.
 */
import { readFileSync } from "node:fs";
import { config } from "dotenv";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const MIGRATIONS = "drizzle";

interface Snapshot {
  tables: Record<
    string,
    {
      name: string;
      columns: Record<string, { name: string; type: string; notNull: boolean }>;
      uniqueConstraints: Record<string, unknown>;
    }
  >;
  enums: Record<string, { name: string; values: string[] }>;
}

const normalizeType = (type: string) =>
  type
    .replace(/"/g, "")
    .replace("timestamp without time zone", "timestamp")
    .replace(/,\s+/g, ",");

async function isBaselineApplied(pool: Pool) {
  const exists = await pool.query(
    "select to_regclass('drizzle.__drizzle_migrations') as name"
  );
  if (!exists.rows[0].name) return false;
  const rows = await pool.query(
    "select 1 from drizzle.__drizzle_migrations limit 1"
  );
  return rows.rowCount! > 0;
}

async function hasTables(pool: Pool) {
  const result = await pool.query(
    "select 1 from information_schema.tables where table_schema = 'public' limit 1"
  );
  return result.rowCount! > 0;
}

/** Lists everything in the baseline that the database lacks or differs in. */
async function findDifferences(pool: Pool): Promise<string[]> {
  const snapshot: Snapshot = JSON.parse(
    readFileSync(`${MIGRATIONS}/meta/0000_snapshot.json`, "utf8")
  );

  const columns = await pool.query<{
    table: string;
    column: string;
    type: string;
    notnull: boolean;
  }>(
    `select c.relname as "table", a.attname as "column",
            format_type(a.atttypid, a.atttypmod) as type, a.attnotnull as notnull
       from pg_attribute a
       join pg_class c on c.oid = a.attrelid
      where c.relnamespace = 'public'::regnamespace
        and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped`
  );
  const uniques = await pool.query<{ name: string }>(
    "select indexname as name from pg_indexes where schemaname = 'public'"
  );
  const enums = await pool.query<{ name: string; labels: string[] }>(
    `select t.typname as name,
            array_agg(e.enumlabel::text order by e.enumsortorder) as labels
       from pg_type t join pg_enum e on e.enumtypid = t.oid
      where t.typnamespace = 'public'::regnamespace
      group by t.typname`
  );

  const actual = new Map(
    columns.rows.map((row) => [`${row.table}.${row.column}`, row])
  );
  const indexNames = new Set(uniques.rows.map((row) => row.name));
  const differences: string[] = [];

  for (const table of Object.values(snapshot.tables)) {
    for (const expected of Object.values(table.columns)) {
      const key = `${table.name}.${expected.name}`;
      const found = actual.get(key);
      if (!found) {
        differences.push(`missing column ${key}`);
      } else if (normalizeType(found.type) !== normalizeType(expected.type)) {
        differences.push(`${key} is ${found.type}, expected ${expected.type}`);
      } else if (found.notnull !== expected.notNull) {
        differences.push(`${key} nullability differs`);
      }
    }
    for (const name of Object.keys(table.uniqueConstraints)) {
      if (!indexNames.has(name)) differences.push(`missing unique ${name}`);
    }
  }

  for (const expected of Object.values(snapshot.enums)) {
    const found = enums.rows.find((row) => row.name === expected.name);
    if (!found || found.labels.join("|") !== expected.values.join("|")) {
      differences.push(`enum ${expected.name} differs`);
    }
  }

  return differences;
}

async function baseline(pool: Pool) {
  if (await isBaselineApplied(pool)) {
    console.log("Migration history already exists. Nothing to do.");
    return;
  }
  if (!(await hasTables(pool))) {
    console.log("The database is empty. Run `pnpm db:migrate` directly.");
    return;
  }

  const differences = await findDifferences(pool);
  if (differences.length > 0) {
    throw new Error(
      `The database does not match the baseline:\n- ${differences.join("\n- ")}`
    );
  }

  const [first] = readMigrationFiles({ migrationsFolder: MIGRATIONS });
  await pool.query("create schema if not exists drizzle");
  await pool.query(
    `create table if not exists drizzle.__drizzle_migrations (
       id serial primary key, hash text not null, created_at bigint)`
  );
  await pool.query(
    "insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)",
    [first.hash, first.folderMillis]
  );
  console.log("Schema matches. Baseline marked as applied.");
}

/** Rows that must be merged before the unique keys can be created. */
async function findDuplicates(pool: Pool): Promise<string[]> {
  if (!(await hasTables(pool))) return [];
  const applications = await pool.query(
    `select job_id, user_id, count(*) from job_application
      group by job_id, user_id having count(*) > 1`
  );
  const availability = await pool.query(
    `select user_id, day_of_week, count(*) from user_availability
      group by user_id, day_of_week having count(*) > 1`
  );
  return [
    ...applications.rows.map(
      (r) =>
        `job_application: job ${r.job_id}, user ${r.user_id} (${r.count} rows)`
    ),
    ...availability.rows.map(
      (r) =>
        `user_availability: user ${r.user_id}, ${r.day_of_week} (${r.count} rows)`
    ),
  ];
}

async function check(pool: Pool) {
  const duplicates = await findDuplicates(pool);
  if (duplicates.length === 0) {
    console.log("No duplicate rows.");
    return;
  }
  throw new Error(`Duplicate rows found:\n- ${duplicates.join("\n- ")}`);
}

/**
 * Usernames are looked up in lowercase when signing in. Older profile edits
 * could save capital letters, which locked those users out.
 */
async function lowercaseUsernames(pool: Pool, apply: boolean) {
  const { rows } = await pool.query<{ id: string; username: string }>(
    'select id, username from "user" where username is not null'
  );
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.username.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  let changes = 0;
  for (const [lower, group] of groups) {
    if (group.every((row) => row.username === lower)) continue;
    if (group.length > 1) {
      const owners = group.map((row) => `${row.username} (${row.id})`);
      console.log(`Collision, resolve by hand: ${owners.join(", ")}`);
      continue;
    }
    const [row] = group;
    console.log(
      `${apply ? "Renaming" : "Would rename"} ${row.username} -> ${lower}`
    );
    if (apply) {
      await pool.query(
        'update "user" set username = $1, display_username = coalesce(display_username, $2) where id = $3',
        [lower, row.username, row.id]
      );
    }
    changes += 1;
  }
  if (changes === 0) console.log("No usernames need changing.");
  else if (!apply) console.log("Dry run. Add --apply to make these changes.");
}

async function setAdmin(pool: Pool, email: string, revoke: boolean) {
  const { rows } = await pool.query(
    `update "user" set role = $2, updated_at = now()
      where lower(email) = lower($1) and ($2 = 'user' or banned is not true)
      returning name`,
    [email, revoke ? "user" : "admin"]
  );
  if (rows.length === 0) {
    throw new Error("No account with that email that can be changed.");
  }
  console.log(
    `${rows[0].name} is ${revoke ? "no longer" : "now"} an administrator.`
  );
}

async function applyMigrations(pool: Pool) {
  if ((await hasTables(pool)) && !(await isBaselineApplied(pool))) {
    throw new Error(
      "This database has no history. Run `pnpm db:baseline` first."
    );
  }
  await check(pool);
  await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS });
  console.log("Migrations are up to date.");
}

async function main() {
  const [command, ...flags] = process.argv.slice(2);
  const envFile = flags.includes("--prod") ? ".env.prod" : ".env";
  const { error } = config({ path: envFile, override: true, quiet: true });
  if (error || !process.env.DATABASE_URL) {
    throw new Error(`DATABASE_URL not found in ${envFile}`);
  }

  const { hostname, pathname } = new URL(process.env.DATABASE_URL);
  console.log(`Database: ${hostname}${pathname} (from ${envFile})`);

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    if (command === "baseline") await baseline(pool);
    else if (command === "migrate") await applyMigrations(pool);
    else if (command === "check") await check(pool);
    else if (command === "admin") {
      const email = flags.find((flag) => !flag.startsWith("--"));
      if (!email) throw new Error("Usage: pnpm admin:grant <email> [--prod]");
      await setAdmin(pool, email, flags.includes("--revoke"));
    } else if (command === "usernames") {
      await lowercaseUsernames(pool, flags.includes("--apply"));
    } else {
      throw new Error(
        "Usage: db.ts <baseline|migrate|check|usernames|admin> [--prod]"
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

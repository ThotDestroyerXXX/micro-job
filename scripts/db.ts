/**
 * Database migration helper.
 *
 *   pnpm db:baseline [--prod]  mark the baseline as applied on a database that
 *                              was originally created with `drizzle-kit push`
 *   pnpm db:migrate  [--prod]  apply pending migrations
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

async function applyMigrations(pool: Pool) {
  if ((await hasTables(pool)) && !(await isBaselineApplied(pool))) {
    throw new Error("This database has no history. Run `pnpm db:baseline` first.");
  }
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
    else throw new Error("Usage: db.ts <baseline|migrate> [--prod]");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

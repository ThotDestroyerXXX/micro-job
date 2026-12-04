import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { config, parse } from "dotenv";

config({ path: resolve(process.cwd(), ".env"), quiet: true });

/** Neon exposes one database through a pooled and a direct hostname. */
function databaseId(url: string): string {
  const { hostname, pathname } = new URL(url);
  return hostname.replace("-pooler", "") + pathname;
}

/**
 * Tests create and delete rows, so they must never run against production.
 * `.env.prod` (git-ignored) is where the production connection string lives.
 */
export function assertSafeDatabase(): void {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing in .env");
  if (process.env.VERCEL) throw new Error("Refusing to run tests on Vercel");

  const productionFile = resolve(process.cwd(), ".env.prod");
  if (!existsSync(productionFile)) return;

  const productionUrl = parse(readFileSync(productionFile)).DATABASE_URL;
  if (productionUrl && databaseId(productionUrl) === databaseId(url)) {
    throw new Error(
      "Refusing to run tests: .env points to the production database"
    );
  }
}

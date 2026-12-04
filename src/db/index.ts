import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

// One pool per server process; kept across hot reloads while developing
const globalForDb = globalThis as unknown as { pool?: Pool };

function createPool() {
  const pool = new Pool({
    // Use Neon's pooled ("-pooler") connection string
    connectionString: process.env.DATABASE_URL,
    idleTimeoutMillis: 5000,
  });
  // Lets Vercel close idle connections before it suspends a function
  attachDatabasePool(pool);
  return pool;
}

const pool = globalForDb.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

const db = drizzle({ client: pool, schema: schema });

export default db;

import { createTestPool, removeTestData } from "../support/db";

export default async function globalTeardown() {
  const pool = createTestPool();
  await removeTestData(pool, "e2e");
  await pool.end();
}

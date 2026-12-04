export interface PostgresAdmin {
  query(database: string, sql: string): Promise<Array<Record<string, unknown>>>;
}

export interface Clock {
  sleep(ms: number): Promise<void>;
}

const GATE_DATABASE = 'postgres';

/** Two consecutive successes, with the same pause the shell used to wait out init restart. */
export async function waitForGatePostgres(
  db: PostgresAdmin,
  clock: Clock,
  attempts = 60,
): Promise<void> {
  await waitAttempt(db, clock, attempts);
}

async function waitAttempt(db: PostgresAdmin, clock: Clock, remaining: number): Promise<void> {
  if (remaining === 0) throw new Error('FAIL postgres-ready');
  if (await probe(db)) {
    await clock.sleep(2000);
    if (await probe(db)) return;
  }
  await clock.sleep(1000);
  await waitAttempt(db, clock, remaining - 1);
}

async function probe(db: PostgresAdmin): Promise<boolean> {
  try {
    await db.query(GATE_DATABASE, 'SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function prepareGateDatabases(db: PostgresAdmin): Promise<string> {
  const rows = await db.query(GATE_DATABASE, 'SHOW server_version');
  const version = rows[0]?.server_version;
  if (typeof version !== 'string' || version === '') {
    throw new Error('postgres server_version is missing');
  }
  await db.query(GATE_DATABASE, 'CREATE DATABASE odoo_test_gate');
  await db.query(GATE_DATABASE, 'CREATE DATABASE odoo_shadow');
  return version;
}

export const systemClock: Clock = {
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

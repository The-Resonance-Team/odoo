import type { Client } from 'pg';
import { sqlState } from './modern-test-helpers';

// Seeds one partner pair, currency, company and user with fixed ids (rolled back by the caller).
export async function seedBase(client: Client) {
  await client.query(`
    INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'User'), (2, 'Company');
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
    INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
    INSERT INTO "User" (id, login, partner_id, default_company_id) OVERRIDING SYSTEM VALUE VALUES (7, 'u@example.test', 1, 1);
  `);
}

// Runs each statement in order inside its own savepoint and returns [sql, SQLSTATE or null] pairs.
export async function statesOf(client: Client, statements: string[]) {
  return statements.reduce<Promise<[string, string | null][]>>(
    async (prior, sql) => [...(await prior), [sql, await sqlState(client, sql)]],
    Promise.resolve([]),
  );
}

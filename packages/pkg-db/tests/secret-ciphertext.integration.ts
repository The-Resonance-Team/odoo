import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';
import { EXPECTED_MIGRATIONS, assertMigrationInventory } from './migration-history';

// Q2 (ADR 0009): every secret column carries a CHECK that accepts only an `enc:v1:` envelope.
const SECRET_COLUMNS = 103;
const envelope = `enc:v1:k1:${'A'.repeat(38)}`;

function markedColumns(): number {
  const root = new URL('../prisma/models/', import.meta.url);
  let count = 0;
  const walk = (dir: URL) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const child = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
      if (entry.isDirectory()) walk(child);
      else if (entry.name.endsWith('.prisma')) {
        count += readFileSync(child, 'utf8')
          .split('\n')
          .filter(
            (line) => line.includes('ciphertext (ADR 0009)') && /\s(String|Bytes)\??\s/.test(line),
          ).length;
      }
    }
  };
  walk(root);
  return count;
}

test('secret migrations are pinned and the schema marks 103 columns', () => {
  assertMigrationInventory();
  const pinned = EXPECTED_MIGRATIONS.filter((name) => name.endsWith('__z_secret_ciphertext'));
  expect(pinned).toHaveLength(62);
  expect(markedColumns()).toBe(SECRET_COLUMNS);
});

test('the migrated database has one ciphertext CHECK per secret column', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  await client.connect();
  try {
    const checks = await client.query(
      `SELECT conrelid::regclass AS table_name, conname FROM pg_constraint
       WHERE contype = 'c' AND conname LIKE '%\\_ciphertext\\_check' AND connamespace = current_schema()::regnamespace`,
    );
    expect(checks.rowCount).toBe(SECRET_COLUMNS);
    const type = await client.query(
      `SELECT data_type FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'IapAccount' AND column_name = 'account_token'`,
    );
    expect(type.rows[0]?.data_type).toBe('text');
  } finally {
    await client.end();
  }
});

test('text and bytea secret columns reject plaintext and accept an envelope or NULL', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    const service = await client.query(
      `INSERT INTO "IapService" (technical_name, name, description, unit_name, integer_balance)
       VALUES ('q2', '{}', '{}', '{}', false) RETURNING id`,
    );
    const serviceId = service.rows[0].id;
    const insertToken = async (value: string | null) => {
      await client.query('SAVEPOINT s');
      try {
        await client.query(`INSERT INTO "IapAccount" (service_id, account_token) VALUES ($1, $2)`, [
          serviceId,
          value,
        ]);
        await client.query('RELEASE SAVEPOINT s');
      } catch (error) {
        await client.query('ROLLBACK TO SAVEPOINT s');
        throw error;
      }
    };
    await insertToken(envelope);
    await insertToken(null);
    const pattern = /account_token_ciphertext_check/;
    await expect(insertToken('plaintext-token')).rejects.toThrow(pattern);
    await expect(insertToken(`enc:v2:k1:${'A'.repeat(38)}`)).rejects.toThrow(pattern);
    await expect(insertToken('enc:v1:k1:short')).rejects.toThrow(pattern);
    await expect(insertToken(` ${envelope}`)).rejects.toThrow(pattern);

    const insertKey = async (value: Buffer | null) => {
      await client.query('SAVEPOINT b');
      try {
        await client.query(
          `INSERT INTO "MailServer" (name, smtp_authentication, smtp_encryption, smtp_ssl_private_key)
           VALUES ('q2', 'login', 'none', $1)`,
          [value],
        );
        await client.query('RELEASE SAVEPOINT b');
      } catch (error) {
        await client.query('ROLLBACK TO SAVEPOINT b');
        throw error;
      }
    };
    await insertKey(Buffer.from(envelope, 'ascii'));
    await insertKey(null);
    await expect(insertKey(Buffer.from('-----BEGIN PRIVATE KEY-----'))).rejects.toThrow(
      /smtp_ssl_private_key_ciphertext_check/,
    );
    await expect(insertKey(Buffer.from([0xff, 0xfe, 0x00]))).rejects.toThrow(
      /smtp_ssl_private_key_ciphertext_check/,
    );
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
});

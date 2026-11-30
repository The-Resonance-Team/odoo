import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { testDatabaseUrl } from './test-database';

const containerId = 'c'.repeat(64);
const nonce = '11111111-2222-3333-4444-555555555555';
const proof = `${containerId}:${nonce}:55493`;
const url = `postgresql://odoo_test:${nonce}@127.0.0.1:55493/odoo_test`;

test('refuses caller-chosen matching URL and proof before client creation', () => {
  const clientModule = fileURLToPath(new URL('./test-client.ts', import.meta.url));
  const probe = `
import { mock } from 'bun:test';
let clientCalls = 0;
mock.module('@odoo/pkg-db/client', () => ({
  getPrisma: () => {
    clientCalls += 1;
    throw new Error('client factory called');
  },
}));
const { connectTestClient } = await import(${JSON.stringify(clientModule)});
let refusal = '';
try {
  connectTestClient();
} catch (error) {
  refusal = String(error);
}
if (clientCalls !== 0 || !refusal.includes('owned isolated fixture')) {
  process.stderr.write('host guard accepted caller proof or constructed a client\\n');
  process.exitCode = 1;
}
`;
  const child = spawnSync(process.execPath, ['--no-env-file', '-e', probe], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    encoding: 'utf8',
    env: {
      PATH: dirname(process.execPath),
      POSTGRES_PASSWORD: nonce,
      SCHEMA_TEST_DATABASE_URL: url,
      SCHEMA_TEST_FIXTURE_PROOF: proof,
    },
  });
  expect({ status: child.status, stderr: child.stderr }).toEqual({
    status: 0,
    stderr: '',
  });
});

test.each([
  undefined,
  'not a url',
  `postgresql://odoo_test:22222222-2222-3333-4444-555555555555@127.0.0.1:55493/odoo_test`,
  `postgresql://odoo_test:${nonce}@127.0.0.1:55494/odoo_test`,
  `postgresql://odoo_test:${nonce}@localhost:55493/odoo_test`,
  `postgresql://odoo_test:${nonce}@remote.example/odoo_test`,
  `postgresql://odoo_test:${nonce}@127.0.0.1/odoo_test`,
  `postgresql://odoo_test:${nonce}@127.0.0.1:55493/odoo_test_fresh`,
  `postgresql://odoo_test:${nonce}@127.0.0.1:55493/odoo_test?host=remote.example`,
  `postgresql://odoo_test:${nonce}@127.0.0.1:55493/odoo_test#fragment`,
  `postgresql://other:${nonce}@127.0.0.1:55493/odoo_test`,
  `http://odoo_test:${nonce}@127.0.0.1:55493/odoo_test`,
])('rejects an unauthorized schema test database URL %#', (value) => {
  expect(() => testDatabaseUrl(value, proof)).toThrow();
});

test('rejects a URL when the runner proof is absent or malformed', () => {
  expect(() => testDatabaseUrl(url)).toThrow();
  expect(() => testDatabaseUrl(url, 'not-a-proof')).toThrow();
  expect(() => testDatabaseUrl(undefined, proof)).toThrow();
});

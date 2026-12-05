import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'bun:test';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const bootEnv = { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '' };

function run(code: string): { status: number | null; stdout: string } {
  const result = spawnSync(process.execPath, ['-e', code], {
    cwd: packageRoot,
    env: bootEnv,
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout ?? '' };
}

const entry = "import('@odoo/pkg-db/client')";

test('the client entry point imports without DATABASE_URL', () => {
  const result = run(`${entry}.then((m) => console.log(typeof m.getPrisma))`);
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toBe('function');
});

test('getPrisma fails closed when DATABASE_URL is missing, blank or whitespace', () => {
  const result = run(
    `${entry}.then((m) => {
      const messages = [];
      delete process.env.DATABASE_URL;
      try { m.getPrisma(); } catch (error) { messages.push((error as Error).message); }
      process.env.DATABASE_URL = '';
      try { m.getPrisma(); } catch (error) { messages.push((error as Error).message); }
      process.env.DATABASE_URL = '   ';
      try { m.getPrisma(); } catch (error) { messages.push((error as Error).message); }
      console.log(messages.join('|'));
    })`,
  );
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toBe(
    'DATABASE_URL is required|DATABASE_URL is required|DATABASE_URL is required',
  );
});

test('getPrisma reads DATABASE_URL at call time', () => {
  const result = run(
    `${entry}.then(async (m) => {
      process.env.DATABASE_URL = 'postgresql://u:p@127.0.0.1:5432/odoo_test';
      const client = m.getPrisma();
      console.log(typeof client.$queryRaw);
      await client.$disconnect();
    })`,
  );
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toBe('function');
});

test('getPrisma creates independent clients and honors URL changes', () => {
  const result = run(
    `${entry}.then(async (m) => {
      const urlA = 'postgresql://user-a:pw-a@127.0.0.1:5432/odoo_a';
      const urlB = 'postgresql://user-b:pw-b@127.0.0.1:5432/odoo_b';
      process.env.DATABASE_URL = urlA;
      const a = m.getPrisma();
      process.env.DATABASE_URL = urlB;
      const b = m.getPrisma();
      process.env.DATABASE_URL = urlA;
      const c = m.getPrisma();
      console.log([a === b, b === c, a === c].join(','));
      await Promise.all([a.$disconnect(), b.$disconnect(), c.$disconnect()]);
    })`,
  );
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toBe('false,false,false');
}, 30_000);

test('clearing DATABASE_URL after a call fails closed instead of reusing a client', () => {
  const result = run(
    `${entry}.then(async (m) => {
      process.env.DATABASE_URL = 'postgresql://u:p@127.0.0.1:5432/odoo_test';
      const client = m.getPrisma();
      delete process.env.DATABASE_URL;
      let message = 'no-throw';
      try { m.getPrisma(); } catch (error) { message = (error as Error).message; }
      console.log(message);
      await client.$disconnect();
    })`,
  );
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toBe('DATABASE_URL is required');
}, 30_000);

import { afterAll, expect, test } from 'bun:test';
import {
  BUSINESS_SECRET,
  FIXTURE_PASSWORD,
  type FixtureServer,
  startFixture,
} from './fixture-server';

// Starting a PostgreSQL container and running the comparison suite inside it
// takes seconds on an idle machine but minutes on a loaded self-hosted runner.
const FIXTURE_TIMEOUT_MS = 300_000;

let owned: FixtureServer | undefined;

// Bun abandons a timed-out test, so its own cleanup never runs and the
// container keeps the port and the disk busy for every later run.
afterAll(() => {
  const server = owned;
  owned = undefined;
  server?.stop();
});

test(
  'comparison cases run inside an owned isolated PostgreSQL container',
  async () => {
    const server = await startFixture();
    owned = server;
    try {
      const result = server.runTests();
      const output = `${result.stdout}\n${result.stderr}`
        .replaceAll(FIXTURE_PASSWORD, '[redacted]')
        .replaceAll(BUSINESS_SECRET, '[redacted]');
      if (result.status !== 0) {
        throw new Error(`isolated comparison cases failed: ${output.slice(-4000)}`);
      }
      expect(output).toMatch(/\b7 pass\b/);
      expect(output).toMatch(/\b0 fail\b/);
    } catch (error) {
      owned = undefined;
      try {
        server.stop();
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'comparison cases and cleanup failed', {
          cause: cleanupError,
        });
      }
      throw error;
    }
    server.stop();
    owned = undefined;
  },
  FIXTURE_TIMEOUT_MS,
);

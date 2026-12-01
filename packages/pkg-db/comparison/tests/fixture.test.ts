import { expect, test } from 'bun:test';
import { BUSINESS_SECRET, FIXTURE_PASSWORD, startFixture } from './fixture-server';

test('comparison cases run inside an owned isolated PostgreSQL container', async () => {
  const server = await startFixture();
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
}, 60_000);

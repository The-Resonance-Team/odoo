import { describe, expect, test } from 'bun:test';

const shells = [
  new URL('./pkg-db-gate.sh', import.meta.url),
  new URL('./ticket-driver.sh', import.meta.url),
  new URL('../packages/pkg-tax/scripts/capture.sh', import.meta.url),
];

describe('operator shells', () => {
  test('do not invoke docker or gh', async () => {
    const texts = await Promise.all(shells.map((shell) => Bun.file(shell).text()));
    for (const text of texts) {
      expect(text).not.toMatch(/(^|[^A-Za-z0-9_])docker( |$)/m);
      expect(text).not.toMatch(/(^|[^A-Za-z0-9_])gh( |$)/m);
    }
  });
});

import { expect, test } from 'bun:test';
import { RUN_LABEL_KEY, verifyFixtureOwnership } from './fixture-ownership';

const id = 'a'.repeat(64);
const label = 'run-9f8e7d6c5b4a3210';

test('accepts only the exact id and run label created by this run', () => {
  expect(() => verifyFixtureOwnership(id, label, `${id}|${label}`)).not.toThrow();
});

test.each([
  [`${'b'.repeat(64)}|${label}`, /mismatch/],
  [`${id}|another-run-label-12345`, /mismatch/],
  [`${id}|`, /missing/],
])('rejects an ownership mismatch %#', (inspected, expected) => {
  expect(() => verifyFixtureOwnership(id, label, String(inspected))).toThrow(expected as RegExp);
});

test('rejects a truncated container id', () => {
  const short = id.slice(0, 12);
  expect(() => verifyFixtureOwnership(short, label, `${short}|${label}`)).toThrow(
    /full container id/,
  );
});

test('labels use a dedicated comparison key', () => {
  expect(RUN_LABEL_KEY).toBe('odoo.comparison.run');
});

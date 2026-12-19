import { describe, expect, test } from 'bun:test';

import { computeGcCutoff, DEFAULT_GC_RETENTION_SECONDS } from '../index';

// Odoo 20 source: odoo-old/addons/bus/models/bus.py:15, 80-89 (pinned
// 67611077d3ee) and the Odoo tests test_bus_gc.py::test_default_gc_retention_window
// and ::test_custom_gc_retention_window. A row is deleted when its create_date
// is strictly before the cutoff.

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function isDeleted(now: Date, retentionSeconds: number): boolean {
  return createdAt < computeGcCutoff(now, retentionSeconds);
}

function plusSeconds(date: Date, seconds: number): Date {
  return new Date(date.getTime() + seconds * 1000);
}

describe('computeGcCutoff (bus.py:80-89)', () => {
  test('the default retention keeps half-window rows and deletes older ones', () => {
    expect(createdAt < computeGcCutoff(createdAt, DEFAULT_GC_RETENTION_SECONDS)).toBe(false);
    expect(
      isDeleted(
        plusSeconds(createdAt, DEFAULT_GC_RETENTION_SECONDS / 2),
        DEFAULT_GC_RETENTION_SECONDS,
      ),
    ).toBe(false);
    expect(
      isDeleted(
        plusSeconds(createdAt, DEFAULT_GC_RETENTION_SECONDS + 1),
        DEFAULT_GC_RETENTION_SECONDS,
      ),
    ).toBe(true);
  });

  test('a custom retention from bus.gc_retention_seconds is applied', () => {
    expect(isDeleted(plusSeconds(createdAt, 15000), 25000)).toBe(false);
    expect(isDeleted(plusSeconds(createdAt, 30000), 25000)).toBe(true);
  });

  test('the cutoff is exactly now minus the retention', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    expect(computeGcCutoff(now, 60).toISOString()).toBe('2025-12-31T23:59:00.000Z');
  });
});

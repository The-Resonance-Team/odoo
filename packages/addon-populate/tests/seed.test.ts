import { describe, expect, test } from 'bun:test';

import { MASK_INT32, deriveSeedFrom } from '../index';

describe('deriveSeedFrom', () => {
  test('matches Odoo SHA-256 derivation (seed.py)', () => {
    // Reference values computed from Odoo's algorithm.
    expect(deriveSeedFrom(0, 0)).toBe(745682570);
    expect(deriveSeedFrom(42, 0)).toBe(1416840650);
    expect(deriveSeedFrom(42, 1)).toBe(64878673);
    expect(deriveSeedFrom(42, 2)).toBe(1307930519);
    expect(deriveSeedFrom(123456, 99)).toBe(757787255);
    expect(deriveSeedFrom(2147483647, 7)).toBe(513314531);
  });

  test('is deterministic and within signed int32 positive range', () => {
    const a = deriveSeedFrom(99, 3);
    const b = deriveSeedFrom(99, 3);
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(MASK_INT32);
  });

  test('different indexes produce different seeds for same base', () => {
    const seeds = [0, 1, 2, 3, 4].map((i) => deriveSeedFrom(1, i));
    expect(new Set(seeds).size).toBe(seeds.length);
  });
});

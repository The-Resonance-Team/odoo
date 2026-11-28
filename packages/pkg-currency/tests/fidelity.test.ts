import { describe, expect, it } from 'bun:test';

import { convertUnrounded } from '../index';

const AAA = 1n;
const BBB = 2n;
const ROOT = 10n;
const DAY = '2026-06-15';

function rates(from: number, to: number) {
  return [
    { currency: AAA, company: null, day: '2026-06-14', rate: from },
    { currency: BBB, company: null, day: '2026-06-14', rate: to },
  ];
}

describe('conversion operation order', () => {
  // Odoo computes inverse_rate = 1 / (from.rate / to.rate), not to/from.
  it('keeps divide-then-reciprocal order for 0.1 and 1.9', () => {
    expect(convertUnrounded(1, AAA, BBB, rates(0.1, 1.9), ROOT, DAY)).toBe(19);
  });

  it('keeps divide-then-reciprocal order for 0.3 and 1.7', () => {
    expect(convertUnrounded(1, AAA, BBB, rates(0.3, 1.7), ROOT, DAY)).toBe(1 / (0.3 / 1.7));
  });
});

describe('negative zero', () => {
  it('returns positive zero for a same-currency -0.0 amount', () => {
    const out = convertUnrounded(-0.0, AAA, AAA, rates(1, 2), ROOT, DAY);
    expect(Object.is(out, 0)).toBe(true);
  });

  it('returns positive zero for a different-currency -0.0 amount', () => {
    const out = convertUnrounded(-0.0, AAA, BBB, rates(1, 2), ROOT, DAY);
    expect(Object.is(out, 0)).toBe(true);
  });
});

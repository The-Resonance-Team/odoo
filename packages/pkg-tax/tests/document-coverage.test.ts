// The document vector file covers the buckets its generator promises (scripts/capture-round-globally.py),
// so a recapture with another seed or a generator change cannot silently drop a case kind.
import { describe, expect, test } from 'bun:test';

import { loadDocument } from './vector-files';

describe('round-globally.json covers each bucket of the generator', () => {
  const file = loadDocument('round-globally.json');
  const count = (predicate: (c: (typeof file.cases)[number]) => boolean): number =>
    file.cases.filter(predicate).length;
  const taxes = (c: (typeof file.cases)[number]) => c.input.lines.flatMap((l) => l.taxes);

  test('scope, generator and size', () => {
    expect(file.scope).toBe('round-globally');
    expect(file.generator.name).toBe('round-globally-random-v1');
    expect(file.generator.seed).toBe(20260171);
    expect(file.cases.length).toBe(200);
  });

  test('methods, currencies, line counts and single-line compute_all cases', () => {
    for (const method of ['round_globally', 'round_per_line']) {
      expect(count((c) => c.input.company.taxCalculationRoundingMethod === method)).toBeGreaterThan(
        20,
      );
    }
    for (const currency of ['USD', 'JPY', 'KWD']) {
      expect(count((c) => c.input.currency.name === currency)).toBeGreaterThan(10);
    }
    expect(count((c) => c.input.lines.length >= 5)).toBeGreaterThan(10);
    expect(count((c) => c.input.computeAll)).toBeGreaterThanOrEqual(40);
    expect(
      count(
        (c) =>
          c.input.computeAll && c.input.company.taxCalculationRoundingMethod === 'round_globally',
      ),
    ).toBeGreaterThan(20);
    expect(count((c) => c.output.error !== undefined)).toBe(0);
  });

  test('tax kinds, groups, modes and line flags', () => {
    for (const type of ['percent', 'division', 'fixed', 'group']) {
      expect(count((c) => taxes(c).some((t) => t.amountType === type))).toBeGreaterThan(5);
    }
    expect(count((c) => taxes(c).some((t) => t.includeBaseAmount))).toBeGreaterThan(5);
    expect(count((c) => taxes(c).some((t) => t.priceIncludeField))).toBeGreaterThan(20);
    for (const mode of [false, 'total_excluded', 'total_included']) {
      expect(count((c) => c.input.specialMode === mode)).toBeGreaterThan(10);
    }
    expect(count((c) => c.input.lines.some((l) => l.isRefund))).toBeGreaterThan(5);
    expect(count((c) => c.input.lines.some((l) => l.discount !== 0))).toBeGreaterThan(20);
    expect(count((c) => c.input.lines.some((l) => l.taxes.length === 0))).toBeGreaterThan(3);
    expect(count((c) => c.input.lines.some((l) => Object.is(l.priceUnit, -0)))).toBeGreaterThan(0);
  });

  test('the delta distribution runs', () => {
    const deltas = file.cases
      .flatMap((c) => c.output.lines ?? [])
      .filter((l) => l.deltaTotalExcluded !== 0);
    expect(deltas.length).toBeGreaterThan(20);
    expect(deltas.some((l) => l.deltaTotalExcluded < 0)).toBe(true);
    expect(deltas.some((l) => l.deltaTotalExcluded > 0)).toBe(true);
  });
});

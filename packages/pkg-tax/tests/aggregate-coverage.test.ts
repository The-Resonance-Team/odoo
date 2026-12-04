// The aggregate vector file covers the buckets its generator promises (scripts/capture-aggregate.py), so a
// recapture with another seed or a generator change cannot silently drop a case kind.
import { describe, expect, test } from 'bun:test';

import { loadAggregate } from './vector-files';

import type { AggregateCase } from './aggregate-compare';

const file = loadAggregate('aggregate.json');
const count = (predicate: (c: AggregateCase) => boolean): number =>
  file.cases.filter(predicate).length;
const lines = (c: AggregateCase) => c.output.lines ?? [];
const reps = (c: AggregateCase) =>
  lines(c).flatMap((l) => l.taxesData.flatMap((d) => d.taxRepsData));

describe('aggregate.json covers each bucket of the generator', () => {
  test('scope, generator and size', () => {
    expect(file.scope).toBe('aggregate');
    expect(file.generator.name).toBe('aggregate-random-v1');
    expect(file.generator.seed).toBe(20260179);
    expect(file.cases.length).toBe(200);
    expect(count((c) => c.output.error !== undefined)).toBe(0);
  });

  test('documents: several lines, refunds, rounding methods and currencies', () => {
    expect(count((c) => c.input.lines.length > 1)).toBeGreaterThan(100);
    expect(count((c) => c.input.lines.some((l) => l.isRefund))).toBeGreaterThan(50);
    for (const method of ['round_per_line', 'round_globally']) {
      expect(count((c) => c.input.company.taxCalculationRoundingMethod === method)).toBeGreaterThan(
        50,
      );
    }
    for (const currency of ['USD', 'JPY', 'KWD']) {
      expect(count((c) => c.input.currency.name === currency)).toBeGreaterThan(20);
    }
  });

  test('reverse charge, cash basis and tags in documents', () => {
    expect(
      count((c) => lines(c).some((l) => l.taxesData.some((d) => d.isReverseCharge))),
    ).toBeGreaterThan(50);
    expect(
      count((c) =>
        c.input.lines.some((l) => l.taxes.some((t) => t.taxExigibility === 'on_payment')),
      ),
    ).toBeGreaterThan(50);
    expect(count((c) => c.input.includeCabaTags)).toBeGreaterThan(50);
    expect(count((c) => lines(c).some((l) => l.taxTagIds.length > 0))).toBeGreaterThan(100);
  });

  test('grouping keys: partner, analytic kept and dropped, account fallback, merged lines', () => {
    expect(count((c) => reps(c).some((r) => r.groupingKey.partnerId !== null))).toBeGreaterThan(
      100,
    );
    expect(
      count((c) => reps(c).some((r) => r.groupingKey.analyticDistribution !== null)),
    ).toBeGreaterThan(100);
    expect(
      count(
        (c) =>
          c.input.lines.some((l) => l.analyticDistribution !== null) &&
          reps(c).some((r) => r.groupingKey.analyticDistribution === null),
      ),
    ).toBeGreaterThan(50);
    // A repartition line without an account takes the account of the base line.
    expect(
      count((c) =>
        c.input.lines.some(
          (input, i) =>
            input.accountId !== null &&
            lines(c)[i]!.taxesData.some((d) =>
              d.taxRepsData.some((r) => r.account === input.accountId),
            ),
        ),
      ),
    ).toBeGreaterThan(50);
    const aggregated = (c: AggregateCase) => c.output.aggregated!.first;
    expect(count((c) => aggregated(c).some((g) => g.groupingKey === null))).toBeGreaterThan(20);
    expect(
      count((c) => aggregated(c).some((g) => g.groupingKey !== null && g.lines.length > 1)),
    ).toBeGreaterThan(0);
  });
});

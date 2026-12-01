// Each vector file covers the buckets its generator promises (scripts/capture-*.py), so a
// recapture with another seed or a generator change cannot silently drop a case kind.
import { describe, expect, test } from 'bun:test';

import type { VectorFile } from './vector-compare';
import { groupsOf, leavesOf, load, priceOf, type Case } from './vector-files';

describe('price-included.json covers each bucket of the generator', () => {
  const file = load('price-included.json');
  const count = (predicate: (c: VectorFile['cases'][number]) => boolean): number =>
    file.cases.filter(predicate).length;
  const hasType = (type: string) => (c: VectorFile['cases'][number]) =>
    c.input.taxes.some((t) => t.amountType === type);

  test('scope, generator and size', () => {
    expect(file.scope).toBe('price-included');
    expect(file.generator.name).toBe('price-included-random-v1');
    expect(file.generator.seed).toBe(20260168);
    expect(file.cases.length).toBe(200);
  });

  test('tax kinds, tax counts, modes and currencies', () => {
    for (const type of ['percent', 'division', 'fixed'])
      expect(count(hasType(type))).toBeGreaterThan(20);
    for (const n of [1, 2, 3]) expect(count((c) => c.input.taxes.length === n)).toBeGreaterThan(10);
    for (const mode of [false, 'total_excluded', 'total_included']) {
      expect(count((c) => c.input.specialMode === mode)).toBeGreaterThan(20);
    }
    for (const mode of [null, 'tax_included', 'tax_excluded']) {
      expect(count((c) => c.input.documentTaxMode === mode)).toBeGreaterThan(20);
    }
    for (const currency of ['USD', 'JPY', 'KWD']) {
      expect(count((c) => c.input.currency.name === currency)).toBeGreaterThan(10);
    }
    expect(count((c) => c.input.companyPriceInclude === 'tax_included')).toBeGreaterThan(20);
    expect(
      count((c) => c.input.taxes.some((t) => t.priceIncludeOverride === 'tax_included')),
    ).toBeGreaterThan(20);
    expect(count((c) => c.output.taxes.some((t) => t.priceInclude))).toBeGreaterThan(20);
  });

  test('floating-point buckets', () => {
    const price = (c: VectorFile['cases'][number]): number => c.input.baseLine.priceUnit;
    expect(count((c) => Object.is(price(c), -0))).toBeGreaterThan(0);
    expect(count((c) => price(c) === 1.005)).toBeGreaterThan(0);
    expect(count((c) => price(c) === 2.675)).toBeGreaterThan(0);
    expect(count((c) => price(c) === 0.1 + 0.2)).toBeGreaterThan(0);
    expect(count((c) => price(c) < 0)).toBeGreaterThan(0);
    expect(count((c) => Math.abs(price(c)) >= 1e8)).toBeGreaterThan(0);
    expect(count((c) => c.input.baseLine.quantity < 0)).toBeGreaterThan(0);
    expect(
      count((c) => c.input.taxes.some((t) => t.amountType === 'division' && t.amount === 100)),
    ).toBeGreaterThan(0);
    expect(
      count(
        (c) =>
          c.input.taxes
            .filter((t) => t.amountType === 'percent' && t.priceIncludeOverride === 'tax_included')
            .reduce((s, t) => s + t.amount, 0) === -100,
      ),
    ).toBeGreaterThan(0);
    expect(
      count((c) => new Set(c.input.taxes.map((t) => t.sequence)).size < c.input.taxes.length),
    ).toBeGreaterThan(5);
  });
});

describe('groups.json covers each bucket of the generator', () => {
  const file = load('groups.json');
  const count = (predicate: (c: Case) => boolean): number => file.cases.filter(predicate).length;

  test('scope, generator and size', () => {
    expect(file.scope).toBe('groups');
    expect(file.generator.name).toBe('groups-random-v1');
    expect(file.generator.seed).toBe(20260169);
    expect(file.cases.length).toBe(200);
  });

  test('structural quirks', () => {
    expect(count((c) => groupsOf(c).length > 0)).toBeGreaterThan(40);
    expect(count((c) => groupsOf(c).some((g) => g.children!.length === 0))).toBeGreaterThan(2);
    expect(
      count((c) => {
        const children = new Set(groupsOf(c).flatMap((g) => g.children!.map((t) => t.id)));
        return c.input.taxes.some((t) => t.amountType !== 'group' && children.has(t.id));
      }),
    ).toBeGreaterThan(5);
    expect(
      count((c) => new Set(c.input.taxes.map((t) => t.id)).size < c.input.taxes.length),
    ).toBeGreaterThan(5);
    expect(
      count((c) => {
        const unique = [...new Map(groupsOf(c).map((g) => [g.id, g])).values()];
        const ids = unique.flatMap((g) => g.children!.map((t) => t.id));
        return new Set(ids).size < ids.length;
      }),
    ).toBeGreaterThan(5);
    expect(count((c) => groupsOf(c).some((g) => g.includeBaseAmount))).toBeGreaterThan(20);
    expect(
      count((c) => {
        const unique = [...new Map(groupsOf(c).map((g) => [g.id, g])).values()];
        return new Set(unique.map((g) => g.sequence)).size < unique.length;
      }),
    ).toBeGreaterThan(5);
  });

  test('modes and currencies', () => {
    for (const mode of [false, 'total_excluded', 'total_included']) {
      expect(count((c) => c.input.specialMode === mode)).toBeGreaterThan(20);
    }
    for (const currency of ['JPY', 'KWD']) {
      expect(count((c) => c.input.currency.name === currency)).toBeGreaterThan(10);
    }
  });

  test("groups-000 is Odoo's docstring: [G, B([A, D, F]), E, C] computes as [A, D, F, C, E, G]", () => {
    const docstring = file.cases.find((c) => c.name === 'groups-000')!;
    // Specs A C D E F G are local ids 1 to 6 and B, created last, is 7.
    expect(docstring.input.taxes.map((t) => t.id)).toEqual([6, 7, 4, 2]);
    expect(docstring.output.taxes.map((t) => t.id)).toEqual([1, 3, 5, 2, 4, 6]);
    expect(docstring.output.taxes.map((t) => t.group)).toEqual([7, 7, 7, 0, 0, 0]);
  });
});

describe('base-propagation.json covers each bucket of the generator', () => {
  const file = load('base-propagation.json');
  const count = (predicate: (c: Case) => boolean): number => file.cases.filter(predicate).length;

  test('scope, generator and size', () => {
    expect(file.scope).toBe('base-propagation');
    expect(file.generator.name).toBe('base-propagation-random-v1');
    expect(file.generator.seed).toBe(20260170);
    expect(file.cases.length).toBe(200);
  });

  test('each propagation branch: special mode x price included x include_base_amount', () => {
    for (const mode of [false, 'total_excluded', 'total_included']) {
      for (const priceIncluded of [true, false]) {
        for (const includeBase of [true, false]) {
          expect(
            count(
              (c) =>
                c.input.specialMode === mode &&
                c.output.taxes.length >= 2 &&
                c.output.taxes.some((t) => t.priceInclude) === priceIncluded &&
                leavesOf(c).some((t) => t.includeBaseAmount) === includeBase,
            ),
          ).toBeGreaterThanOrEqual(5);
        }
      }
    }
    expect(
      count(
        (c) =>
          leavesOf(c).some((t) => t.includeBaseAmount) &&
          leavesOf(c).some((t) => t.isBaseAffected === false),
      ),
    ).toBeGreaterThanOrEqual(20);
  });

  test('floating-point buckets and currencies', () => {
    expect(count((c) => Object.is(priceOf(c), -0))).toBeGreaterThan(0);
    for (const price of [1.005, 2.675, 0.1 + 0.2]) {
      expect(count((c) => priceOf(c) === price)).toBeGreaterThan(0);
    }
    expect(count((c) => Math.abs(priceOf(c)) >= 1e8)).toBeGreaterThan(0);
    expect(count((c) => priceOf(c) < 0)).toBeGreaterThan(0);
    expect(count((c) => c.input.baseLine.quantity < 0)).toBeGreaterThan(0);
    for (const currency of ['JPY', 'KWD']) {
      expect(count((c) => c.input.currency.name === currency)).toBeGreaterThan(10);
    }
    expect(count((c) => groupsOf(c).length > 0)).toBeGreaterThan(5);
  });
});

// tax-totals.json and cash-rounding.json cover the buckets their generators promise
// (scripts/capture-tax-totals.py, scripts/capture-cash-rounding.py), and the summary comparator detects changes.
import { describe, expect, test } from 'bun:test';

import { compareDocument } from './document-compare';
import { bitsOf, loadDocument, nextAwayFromZero } from './vector-files';

type Summary = {
  subtotals: { tax_groups: { display_base_amount_currency: number | false }[] }[];
  [key: string]: unknown;
};
const summaryOf = (c: { output: { summary?: Record<string, unknown> } }): Summary =>
  c.output.summary as Summary;

for (const [file, generator, seed] of [
  ['tax-totals.json', 'tax-totals-random-v1', 20260173],
  ['cash-rounding.json', 'cash-rounding-random-v1', 20260174],
] as const) {
  describe(`${file} covers each bucket of the generator`, () => {
    const vectors = loadDocument(file);
    const count = (predicate: (c: (typeof vectors.cases)[number]) => boolean): number =>
      vectors.cases.filter(predicate).length;
    const groupsOf = (c: (typeof vectors.cases)[number]): number =>
      summaryOf(c).subtotals.reduce((total, s) => total + s.tax_groups.length, 0);

    test('scope, generator, size and no Odoo error', () => {
      expect(vectors.generator.name).toBe(generator);
      expect(vectors.generator.seed).toBe(seed);
      expect(vectors.cases.length).toBe(200);
      expect(count((c) => c.output.error !== undefined)).toBe(0);
      expect(count((c) => c.output.summary !== undefined)).toBe(200);
    });

    test('currencies, methods and modes', () => {
      expect(count((c) => c.input.currency.id !== c.input.company.currency.id)).toBeGreaterThan(50);
      expect(count((c) => c.input.currency.id === c.input.company.currency.id)).toBeGreaterThan(50);
      for (const method of ['round_globally', 'round_per_line']) {
        expect(
          count((c) => c.input.company.taxCalculationRoundingMethod === method),
        ).toBeGreaterThan(20);
      }
      for (const mode of [false, 'total_excluded', 'total_included']) {
        expect(count((c) => c.input.specialMode === mode)).toBeGreaterThan(10);
      }
    });

    test('tax groups, subtotals, display base amounts and same_tax_base', () => {
      expect(count((c) => groupsOf(c) >= 2)).toBeGreaterThan(30);
      expect(count((c) => summaryOf(c).subtotals.length >= 2)).toBeGreaterThan(15);
      expect(count((c) => groupsOf(c) === 0)).toBeGreaterThan(2);
      expect(
        count((c) =>
          summaryOf(c).subtotals.some((s) =>
            s.tax_groups.some((g) => g.display_base_amount_currency === false),
          ),
        ),
      ).toBeGreaterThan(10);
      expect(count((c) => summaryOf(c).same_tax_base === true)).toBeGreaterThan(30);
      expect(count((c) => summaryOf(c).same_tax_base === false)).toBeGreaterThan(30);
      const taxes = vectors.cases.flatMap((c) => c.input.lines.flatMap((l) => l.taxes));
      for (const type of ['percent', 'division', 'fixed', 'group']) {
        expect(taxes.some((t) => t.amountType === type)).toBe(true);
      }
    });
  });
}

describe('cash-rounding.json exercises both strategies, the three methods and the cash_rounding lines', () => {
  const vectors = loadDocument('cash-rounding.json');
  const count = (predicate: (c: (typeof vectors.cases)[number]) => boolean): number =>
    vectors.cases.filter(predicate).length;

  test('strategies, methods and roundings', () => {
    for (const strategy of ['add_invoice_line', 'biggest_tax']) {
      expect(count((c) => c.input.cashRounding?.strategy === strategy)).toBeGreaterThan(30);
    }
    for (const method of ['UP', 'DOWN', 'HALF-UP']) {
      expect(count((c) => c.input.cashRounding?.roundingMethod === method)).toBeGreaterThan(10);
    }
    for (const rounding of [0.05, 0.1, 1, 0.5, 0.01]) {
      expect(count((c) => c.input.cashRounding?.rounding === rounding)).toBeGreaterThan(5);
    }
  });

  test('a delta is added to the base or to the biggest tax, and cash_rounding lines win', () => {
    const has = (key: string) => count((c) => key in summaryOf(c));
    expect(has('cash_rounding_base_amount_currency')).toBeGreaterThan(40);
    expect(has('has_biggest_tax_cash_rounding')).toBeGreaterThan(15);
    expect(
      count((c) => c.input.lines.some((l) => l.specialType === 'cash_rounding')),
    ).toBeGreaterThan(20);
    expect(
      count(
        (c) =>
          c.input.lines.some((l) => l.specialType === 'cash_rounding') &&
          !('has_biggest_tax_cash_rounding' in summaryOf(c)) &&
          summaryOf(c).cash_rounding_base_amount_currency !== undefined,
      ),
    ).toBeGreaterThan(10);
  });
});

describe('the summary comparator detects changes', () => {
  const vectors = loadDocument('cash-rounding.json');
  const base = vectors.cases.find((c) => 'has_biggest_tax_cash_rounding' in summaryOf(c))!;

  test('the unchanged case matches', () => {
    expect(compareDocument(base)).toEqual([]);
  });

  test('a one-bit change in a total, a subtotal and a tax group is a diff', () => {
    const total = structuredClone(base);
    const summary = summaryOf(total);
    const before = summary.total_amount_currency as number;
    summary.total_amount_currency = nextAwayFromZero(before);
    expect(bitsOf(summary.total_amount_currency as number) - bitsOf(before)).toBe(1n);
    expect(compareDocument(total)).toHaveLength(1);

    const subtotal = structuredClone(base);
    const first = summaryOf(subtotal).subtotals[0] as unknown as Record<string, number>;
    first.base_amount_currency = nextAwayFromZero(first.base_amount_currency!);
    expect(compareDocument(subtotal)).toHaveLength(1);

    const group = structuredClone(base);
    const entry = summaryOf(group).subtotals.flatMap((s) => s.tax_groups)[0] as unknown as Record<
      string,
      number
    >;
    entry.tax_amount_currency = nextAwayFromZero(entry.tax_amount_currency!);
    expect(compareDocument(group)).toHaveLength(1);
  });

  test('-0 differs from 0, and a missing or extra key is a diff', () => {
    const negative = structuredClone(vectors.cases.find((c) => summaryOf(c).tax_amount === 0)!);
    summaryOf(negative).tax_amount = -0;
    expect(compareDocument(negative).length).toBeGreaterThan(0);

    const missing = structuredClone(base);
    delete summaryOf(missing).has_biggest_tax_cash_rounding;
    expect(compareDocument(missing).some((d) => d.includes('keys'))).toBe(true);

    const extra = structuredClone(base);
    summaryOf(extra).cash_rounding_base_amount = 0.01;
    expect(compareDocument(extra).length).toBeGreaterThan(0);
  });

  test('a different flag, id list or order of subtotals is a diff', () => {
    const flag = structuredClone(base);
    summaryOf(flag).same_tax_base = !summaryOf(flag).same_tax_base;
    expect(compareDocument(flag)).toHaveLength(1);

    const ids = structuredClone(base);
    const group = summaryOf(ids).subtotals.flatMap((s) => s.tax_groups)[0] as unknown as {
      involved_tax_ids: number[];
    };
    group.involved_tax_ids = [...group.involved_tax_ids, 99];
    expect(compareDocument(ids).some((d) => d.includes('involvedTaxIds'))).toBe(true);

    const ordered = structuredClone(
      loadDocument('tax-totals.json').cases.find((c) => summaryOf(c).subtotals.length >= 2)!,
    );
    summaryOf(ordered).subtotals.reverse();
    expect(compareDocument(ordered).length).toBeGreaterThan(0);
  });
});

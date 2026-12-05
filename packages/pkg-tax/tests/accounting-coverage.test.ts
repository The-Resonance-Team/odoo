// The accounting vector files cover the buckets their generators promise (scripts/capture-repartition.py,
// capture-reverse-charge.py, capture-tags.py,
// capture-cash-basis.py), so a recapture with another seed or a generator change
// cannot silently drop a case kind.
import { describe, expect, test } from 'bun:test';

import { floatRound } from '@odoo/pkg-currency/float-round';

import { loadAccounting } from './vector-files';

import type { AccountingCase, AccountingTax } from './accounting-compare';

const leaves = (c: AccountingCase): AccountingTax[] =>
  c.input.taxes.flatMap((t) => (t.amountType === 'group' ? (t.children ?? []) : [t]));

// A tax with more than one tax line of the selected document type and sign.
const multiLine = (c: AccountingCase): boolean =>
  leaves(c).some(
    (t) =>
      (t.repartitionLines ?? []).filter(
        (l) =>
          l.repartitionType === 'tax' &&
          l.documentType === (c.input.isRefund ? 'refund' : 'invoice') &&
          l.factorPercent >= 0,
      ).length > 1,
  );

// The rounding delta moved at least one line away from `round(total * factor)`.
const withDelta = (c: AccountingCase): boolean => {
  if (c.input.roundingMethod !== 'round_per_line') return false;
  return leaves(c).some((tax) => {
    const entries = c.output.taxes.filter((e) => e.id === tax.id && !e.isReverseCharge);
    const total = entries.reduce((sum, e) => sum + e.amount, 0);
    return entries.some((e) => {
      const line = tax.repartitionLines?.find((l) => l.id === e.taxRepartitionLineId);
      if (!line) return false;
      const plain = floatRound((total * line.factorPercent) / 100.0, {
        precisionRounding: c.input.currency.rounding,
      });
      return !Object.is(plain, e.amount);
    });
  });
};

const files = {
  'repartition.json': { generator: 'repartition-random-v1', seed: 20260175 },
  'reverse-charge.json': { generator: 'reverse-charge-random-v1', seed: 20260176 },
  'tags.json': { generator: 'tags-random-v1', seed: 20260177 },
  'cash-basis.json': { generator: 'cash-basis-random-v1', seed: 20260178 },
};

for (const [name, expected] of Object.entries(files)) {
  describe(`${name} covers each bucket of the generator`, () => {
    const file = loadAccounting(name);
    const count = (predicate: (c: AccountingCase) => boolean): number =>
      file.cases.filter(predicate).length;

    test('scope, generator and size', () => {
      expect(file.scope).toBe(name.replace('.json', ''));
      expect(file.generator.name).toBe(expected.generator);
      expect(file.generator.seed).toBe(expected.seed);
      expect(file.cases.length).toBe(200);
    });

    test('rounding methods, currencies, refunds, product tags, special modes and -0 prices', () => {
      for (const method of ['round_per_line', 'round_globally']) {
        expect(count((c) => c.input.roundingMethod === method)).toBeGreaterThan(50);
      }
      for (const currency of ['USD', 'JPY', 'KWD']) {
        expect(count((c) => c.input.currency.name === currency)).toBeGreaterThan(20);
      }
      expect(count((c) => c.input.companyCurrency.name === 'USD')).toBe(200);
      expect(count((c) => c.input.isRefund)).toBeGreaterThan(50);
      expect(count((c) => c.input.productTagIds.length > 0)).toBeGreaterThan(50);
      expect(count((c) => c.input.specialMode !== false)).toBeGreaterThan(40);
      expect(count((c) => Object.is(c.input.baseLine.priceUnit, -0))).toBeGreaterThan(10);
      expect(count((c) => c.input.taxes.some((t) => t.amountType === 'group'))).toBeGreaterThan(0);
    });

    test('several tax lines, accounts and tags', () => {
      expect(count(multiLine)).toBeGreaterThan(50);
      expect(count((c) => c.output.taxes.some((e) => e.accountId === null))).toBeGreaterThan(50);
      expect(count((c) => c.output.taxes.some((e) => e.accountId !== null))).toBeGreaterThan(50);
      expect(count((c) => c.output.baseTags.length > 0)).toBeGreaterThan(100);
      expect(count((c) => !Object.is(c.output.totalVoid, c.output.totalIncluded))).toBeGreaterThan(
        100,
      );
    });
  });
}

describe('bucket of each scope', () => {
  test('repartition: the rounding delta moves a line', () => {
    expect(loadAccounting('repartition.json').cases.filter(withDelta).length).toBeGreaterThan(5);
  });
  test('reverse-charge: reverse entries, with -0 totals', () => {
    const cases = loadAccounting('reverse-charge.json').cases;
    expect(
      cases.filter((c) => c.output.taxes.some((e) => e.isReverseCharge)).length,
    ).toBeGreaterThan(150);
    expect(cases.filter((c) => Object.is(c.output.totalIncluded, -0)).length).toBeGreaterThan(0);
  });
  test('tags: a tax line carries the base tags of a later tax', () => {
    const cases = loadAccounting('tags.json').cases;
    const subsequent = cases.filter((c) =>
      c.output.taxes.some((e) => {
        const tax = leaves(c).find((t) => t.id === e.id);
        const own = (tax?.repartitionLines ?? []).flatMap((l) => l.tagIds ?? []);
        return e.tagIds.some((tag) => !own.includes(tag) && !c.input.productTagIds.includes(tag));
      }),
    );
    expect(subsequent.length).toBeGreaterThan(30);
  });
  test('cash-basis: transition accounts and both values of include_caba_tags', () => {
    const cases = loadAccounting('cash-basis.json').cases;
    const onPayment = (c: AccountingCase): boolean =>
      c.output.taxes.some((e) => e.taxExigibility === 'on_payment');
    // The account of an entry differs from its repartition line's: the transition account swap.
    const swapped = (c: AccountingCase): boolean =>
      c.output.taxes.some((e) => {
        const line = leaves(c)
          .find((t) => t.id === e.id)
          ?.repartitionLines?.find((l) => l.id === e.taxRepartitionLineId);
        return line !== undefined && e.accountId !== (line.accountId ?? null);
      });
    expect(cases.filter((c) => onPayment(c) && !c.input.includeCabaTags).length).toBeGreaterThan(
      50,
    );
    expect(cases.filter((c) => onPayment(c) && c.input.includeCabaTags).length).toBeGreaterThan(30);
    expect(cases.filter(swapped).length).toBeGreaterThan(50);
    expect(
      cases.filter((c) => c.output.taxes.some((e) => e.isReverseCharge)).length,
    ).toBeGreaterThan(30);
  });
});

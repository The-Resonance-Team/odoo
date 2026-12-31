import { describe, expect, test } from 'bun:test';
import { convert, type RateRow } from '@odoo/pkg-currency';
import {
  computeSaleLineAmountInvoiced,
  type SaleInvoiceTotalLine,
  type SaleLineAmountInvoicedInput,
} from '../index';

// Adjacent canonical bigint identities must not collapse to binary-number IDs.
const target = 9007199254740993n;
const foreign = target + 1n;
const root = target + 2n;
const today = '2026-12-31';
const invoice: SaleInvoiceTotalLine = {
  moveState: 'posted',
  directionSign: -1,
  paymentState: null,
  invoiceDate: '2026-12-10',
  priceTotal: 10,
  currencyId: target,
};
const base: SaleLineAmountInvoicedInput = {
  currencyId: target,
  currencyRounding: 0.01,
  rootCompanyId: root,
  currencyRates: [],
  today,
  invoiceLines: [],
};
function compute(
  invoiceLines: readonly SaleInvoiceTotalLine[],
  overrides: Partial<SaleLineAmountInvoicedInput> = {},
): number {
  return computeSaleLineAmountInvoiced({ ...base, ...overrides, invoiceLines });
}
function rate(
  currency: bigint,
  value: number | null,
  day = '2026-12-01',
  company: bigint | null = root,
): RateRow {
  return { currency, company, day, rate: value };
}
const duplicateRates = [rate(foreign, 2), rate(foreign, 3)];

describe('pure tax-inclusive invoiced amount through public entry', () => {
  test('empty supplied relation has zero tax-inclusive invoiced amount', () => {
    expect(compute([])).toBe(0);
  });
  test.each(['posted', 'draft', 'cancel', 'other'])(
    'state %s admits only posted or legacy',
    (moveState) => {
      expect(compute([{ ...invoice, moveState }])).toBe(moveState === 'posted' ? 10 : 0);
      expect(compute([{ ...invoice, moveState, paymentState: 'invoicing_legacy' }])).toBe(10);
      expect(compute([{ ...invoice, moveState, paymentState: 'paid' }])).toBe(
        moveState === 'posted' ? 10 : 0,
      );
    },
  );
  for (const [label, directionSign] of [
    ['entry', 1],
    ['in_invoice', 1],
    ['out_refund', 1],
    ['in_receipt', 1],
    ['out_invoice', -1],
    ['in_refund', -1],
    ['out_receipt', -1],
  ] as const) {
    test(`${label} uses the supplied sign without a move-type gate`, () => {
      expect(
        compute([{ ...invoice, directionSign, currencyId: foreign }], {
          currencyRates: [rate(foreign, 2)],
        }),
      ).toBe(5 * -directionSign);
      // A caller override is authoritative; this function does not classify moves.
      expect(compute([{ ...invoice, directionSign: directionSign === 1 ? -1 : 1 }])).toBe(
        10 * directionSign,
      );
    });
  }
  test('invoices add and refunds subtract signed tax-inclusive totals, including negatives and zero', () => {
    expect(compute([invoice, { ...invoice, directionSign: 1 as const, priceTotal: 3 }])).toBe(7);
    expect(compute([{ ...invoice, priceTotal: -10 }])).toBe(-10);
    expect(compute([{ ...invoice, directionSign: 1 as const, priceTotal: -3 }])).toBe(3);
    expect(compute([{ ...invoice, directionSign: 1 as const }])).toBe(-10);
    expect(compute([invoice, { ...invoice, directionSign: 1 as const }])).toBe(0);
    expect(compute([{ ...invoice, priceTotal: -0 }])).toBe(0);
  });
  test('keeps undated lines without a cutoff or with a null cutoff', () => {
    const lines = [{ ...invoice, invoiceDate: null }];
    expect(compute(lines)).toBe(10);
    expect(compute(lines, { accrualEntryDate: null })).toBe(10);
    expect(compute(lines, { accrualEntryDate: '' })).toBe(10);
  });
  test('cutoff is inclusive, excludes undated/later dates and does not use today', () => {
    const invoiceLines = [
      { ...invoice, invoiceDate: '2026-12-09', priceTotal: 1 },
      { ...invoice, priceTotal: 2 },
      { ...invoice, invoiceDate: '2026-12-11', currencyId: foreign },
      { ...invoice, invoiceDate: null, currencyId: foreign },
    ];
    expect(
      compute(invoiceLines, {
        accrualEntryDate: '2026-12-10',
        today: '2026-12-01',
        currencyRates: duplicateRates,
      }),
    ).toBe(3);
  });
  test('invoice date selects strict-before rates; missing invoice date uses supplied today', () => {
    const currencyRates = [rate(foreign, 2), rate(foreign, 4, '2026-12-10')];
    const line = { ...invoice, currencyId: foreign };
    expect(compute([line], { currencyRates })).toBe(5);
    expect(compute([{ ...line, invoiceDate: null }], { currencyRates })).toBe(2.5);
    expect(compute([line], { currencyRates, today: '2026-12-01' })).toBe(5);
  });
  test('converts multiple currencies with root priority and exact bigint identity', () => {
    const third = foreign + 10n;
    const currencyRates = [
      rate(target, 6),
      rate(foreign, 2),
      rate(foreign, 100, '2026-12-09', null),
      rate(foreign, 200, '2026-12-09', root + 1n),
      rate(third, 4, '2026-12-01', null),
    ];
    expect(
      compute(
        [
          { ...invoice, currencyId: foreign },
          { ...invoice, currencyId: third, directionSign: 1 as const, priceTotal: 4 },
        ],
        { currencyRates },
      ),
    ).toBe(24);
    expect(
      compute([{ ...invoice, currencyId: foreign }], {
        currencyRates,
        rootCompanyId: root + 2n,
      }),
    ).toBe(0.1);
  });
  test('inherits earliest future fallback, null coalescing, zero and missing-rate fallback', () => {
    const line = { ...invoice, currencyId: foreign };
    expect(compute([line], { currencyRates: [rate(foreign, 4, '2027-01-01')] })).toBe(2.5);
    expect(
      compute([line], { currencyRates: [rate(foreign, 4), rate(foreign, null, '2026-12-09')] }),
    ).toBe(2.5);
    expect(compute([line], { currencyRates: [rate(foreign, null)] })).toBe(10);
    expect(compute([line], { currencyRates: [rate(foreign, 0)] })).toBe(10);
    expect(compute([line])).toBe(10);
  });
  test('rounds each conversion, including same currency, before summation', () => {
    const half = { ...invoice, priceTotal: 0.005 };
    expect(compute([half, { ...half }])).toBe(0.02);
    expect(compute([{ ...invoice, priceTotal: 1.025 }], { currencyRounding: 0.05 })).toBe(1.05);
    expect(compute([{ ...half, priceTotal: -0.005 }])).toBe(-0.01);
    expect(compute([{ ...invoice, priceTotal: 0.004 }])).toBe(0);
    expect(
      compute(
        [
          { ...half, currencyId: foreign },
          { ...half, currencyId: foreign },
        ],
        { currencyRates: [rate(foreign, 2)], currencyRounding: 0.005 },
      ),
    ).toBe(0.01);
  });
  test('returns raw sequential binary addition without final Monetary coercion', () => {
    expect(
      compute([
        { ...invoice, priceTotal: 0.1 },
        { ...invoice, priceTotal: 0.2 },
      ]),
    ).toBe(0.1 + 0.2);
    const large = { ...invoice, priceTotal: 1e16 };
    const small = { ...invoice, priceTotal: 1 };
    const refund = { ...large, directionSign: 1 as const };
    expect(compute([large, small, refund])).toBe(0);
    expect(compute([large, refund, small])).toBe(1);
    expect(compute([small, large, refund, small])).toBe(1);
  });
  test('each distinct duplicate-valued relation line contributes', () => {
    expect(compute([invoice, { ...invoice }, { ...invoice }])).toBe(30);
  });
  test('inherits conversion operation order through the public currency primitive', () => {
    const currencyRates = [rate(foreign, 0.3), rate(target, 1.7)];
    expect(
      compute([{ ...invoice, currencyId: foreign, priceTotal: 1 }], {
        currencyRates,
        currencyRounding: 1e-15,
      }),
    ).toBe(convert(1, foreign, target, currencyRates, root, '2026-12-10', 1e-15));
  });
  test('propagates duplicate guards only for evaluated source or target currency rates', () => {
    const line = { ...invoice, currencyId: foreign };
    expect(() => compute([line], { currencyRates: duplicateRates })).toThrow('duplicate rate');
    expect(() =>
      compute([line], {
        currencyRates: [rate(target, 1), rate(target, 2)],
      }),
    ).toThrow('duplicate rate');
    expect(
      compute([line], {
        currencyRates: [
          ...duplicateRates.map((row) => ({ ...row, currency: foreign + 1n })),
          ...duplicateRates.map((row) => ({ ...row, company: root + 1n })),
        ],
      }),
    ).toBe(10);
  });
  test('zero, same-currency and ineligible states leave unused duplicate rates untouched', () => {
    expect(
      compute([{ ...invoice, currencyId: foreign, priceTotal: 0 }], {
        currencyRates: duplicateRates,
      }),
    ).toBe(0);
    expect(
      compute([invoice], {
        currencyRates: [rate(target, 1), rate(target, 2)],
      }),
    ).toBe(10);
    expect(
      compute(
        ['draft', 'cancel', 'other'].map((moveState) => ({
          ...invoice,
          currencyId: foreign,
          moveState,
        })),
        { currencyRates: duplicateRates },
      ),
    ).toBe(0);
  });
  test('is deterministic and does not mutate frozen input, relation lines or rate rows', () => {
    const input = Object.freeze({
      ...base,
      invoiceLines: Object.freeze([Object.freeze({ ...invoice, currencyId: foreign })]),
      currencyRates: Object.freeze([Object.freeze(rate(foreign, 2))]),
    });
    const before = {
      ...input,
      invoiceLines: input.invoiceLines.map((line) => ({ ...line })),
      currencyRates: input.currencyRates.map((row) => ({ ...row })),
    };
    expect(computeSaleLineAmountInvoiced(input)).toBe(5);
    expect(computeSaleLineAmountInvoiced(input)).toBe(5);
    expect(input).toEqual(before);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  computeDeductedWithholdingAmount,
  computeResidualWithholdingAmount,
  computeWithholdingNetResidualAmount,
  computeWithholdingTotalAmount,
  prepareProductBaseLineWithholding,
  reconciledInfoIsWithhold,
} from '@odoo/addon-l10n-account-withholding-tax';
import type { BaseLineInput } from '@odoo/pkg-tax';

import { company, currency, tax, taxGroup, withholdingTax } from './fixtures';

const wth = withholdingTax({ id: 7, amount: -10, includeBaseAmount: false });

const line = (overrides: Partial<BaseLineInput> = {}): BaseLineInput => ({
  id: 1,
  priceUnit: 1000,
  quantity: 1,
  taxes: [wth],
  currency: currency(1),
  rate: 1,
  ...overrides,
});

describe('computeWithholdingTotalAmount', () => {
  // models/account_move.py:37-66.
  test('an invoice sums the withholding tax amounts of its lines, negated', () => {
    expect(
      computeWithholdingTotalAmount({
        isInvoice: true,
        currencyRounding: 0.01,
        company: company(),
        lines: [line()],
      }),
    ).toBe(100);
  });

  test('several lines add up', () => {
    expect(
      computeWithholdingTotalAmount({
        isInvoice: true,
        currencyRounding: 0.01,
        company: company(),
        lines: [line({ id: 1 }), line({ id: 2, priceUnit: 500 })],
      }),
    ).toBe(150);
  });

  test('a non-invoice has zero', () => {
    expect(
      computeWithholdingTotalAmount({
        isInvoice: false,
        currencyRounding: 0.01,
        company: company(),
        lines: [line()],
      }),
    ).toBe(0);
  });

  test('a line without withholding tax is skipped', () => {
    expect(
      computeWithholdingTotalAmount({
        isInvoice: true,
        currencyRounding: 0.01,
        company: company(),
        lines: [line({ taxes: [tax({ id: 8, amount: 15 })] })],
      }),
    ).toBe(0);
  });

  test('a withholding tax inside a group counts', () => {
    expect(
      computeWithholdingTotalAmount({
        isInvoice: true,
        currencyRounding: 0.01,
        company: company(),
        lines: [line({ taxes: [taxGroup([wth])] })],
      }),
    ).toBe(100);
  });

  test('only withholding taxes count when mixed with others', () => {
    expect(
      computeWithholdingTotalAmount({
        isInvoice: true,
        currencyRounding: 0.01,
        company: company(),
        lines: [line({ taxes: [tax({ id: 8, amount: 15 }), wth] })],
      }),
    ).toBe(100);
  });

  test('the total is rounded at the move currency', () => {
    expect(
      computeWithholdingTotalAmount({
        isInvoice: true,
        currencyRounding: 0.01,
        company: company(),
        lines: [line({ priceUnit: 999.99, taxes: [withholdingTax({ id: 9, amount: -1 })] })],
      }),
    ).toBe(10);
  });
});

describe('computeDeductedWithholdingAmount', () => {
  // models/account_move.py:68-95.
  test('the settled ratio of a counterpart move applies to its withholding lines', () => {
    const calls: [number, number, number, string][] = [];
    const deducted = computeDeductedWithholdingAmount({
      lines: [
        {
          partialGroups: [
            {
              counterpartMoveDate: '2024-01-01',
              partials: [{ amountCurrency: 500, counterpartAmountCurrency: 1000 }],
              counterpartWithholdingLines: [{ currencyId: 2, amountCurrency: -100 }],
            },
          ],
        },
      ],
      toCurrencyId: 1,
      convert: (amount, from, to, date) => {
        calls.push([amount, from, to, date]);
        return amount * 2;
      },
    });
    expect(deducted).toBe(100);
    expect(calls).toEqual([[50, 2, 1, '2024-01-01']]);
  });

  test('the partial ratios of one counterpart move add up', () => {
    expect(
      computeDeductedWithholdingAmount({
        lines: [
          {
            partialGroups: [
              {
                counterpartMoveDate: '2024-01-01',
                partials: [
                  { amountCurrency: 500, counterpartAmountCurrency: 1000 },
                  { amountCurrency: 250, counterpartAmountCurrency: 1000 },
                ],
                counterpartWithholdingLines: [{ currencyId: 2, amountCurrency: -100 }],
              },
            ],
          },
        ],
        toCurrencyId: 1,
        convert: (amount) => amount,
      }),
    ).toBe(75);
  });

  test('a zero counterpart amount is skipped and several lines sum', () => {
    expect(
      computeDeductedWithholdingAmount({
        lines: [
          {
            partialGroups: [
              {
                counterpartMoveDate: '2024-01-01',
                partials: [{ amountCurrency: 500, counterpartAmountCurrency: 0 }],
                counterpartWithholdingLines: [{ currencyId: 2, amountCurrency: -100 }],
              },
              {
                counterpartMoveDate: '2024-02-01',
                partials: [{ amountCurrency: 100, counterpartAmountCurrency: 100 }],
                counterpartWithholdingLines: [
                  { currencyId: 2, amountCurrency: -10 },
                  { currencyId: 2, amountCurrency: -5 },
                ],
              },
            ],
          },
        ],
        toCurrencyId: 1,
        convert: (amount) => amount,
      }),
    ).toBe(15);
  });
});

describe('residual withholding amounts', () => {
  test('the residual is the total minus the deducted amount', () => {
    // models/account_move.py:97-103.
    expect(computeResidualWithholdingAmount(100, 40)).toBe(60);
  });

  test('a positive residual is deducted from the amount residual', () => {
    // models/account_move.py:105-111.
    expect(computeWithholdingNetResidualAmount(500, 60)).toBe(440);
    expect(computeWithholdingNetResidualAmount(500, 0)).toBe(500);
    expect(computeWithholdingNetResidualAmount(500, -10)).toBe(500);
  });
});

describe('prepareProductBaseLineWithholding', () => {
  // models/account_move.py:113-121.
  test('only a payment invoice line with withholding taxes is adjusted', () => {
    expect(
      prepareProductBaseLineWithholding({
        hasOriginPayment: false,
        withholdingTaxIds: [7],
        withholdingTaxLine: { name: '0005' },
      }),
    ).toEqual({ calculateWithholdingTaxes: false });
    expect(
      prepareProductBaseLineWithholding({
        hasOriginPayment: true,
        withholdingTaxIds: [],
        withholdingTaxLine: null,
      }),
    ).toEqual({ calculateWithholdingTaxes: false });
  });

  test('the withholding is included and the tax line name is reused when set', () => {
    expect(
      prepareProductBaseLineWithholding({
        hasOriginPayment: true,
        withholdingTaxIds: [7],
        withholdingTaxLine: { name: '0005' },
      }),
    ).toEqual({ calculateWithholdingTaxes: true, manualTaxLineName: '0005' });
    expect(
      prepareProductBaseLineWithholding({
        hasOriginPayment: true,
        withholdingTaxIds: [7],
        withholdingTaxLine: { name: null },
      }),
    ).toEqual({ calculateWithholdingTaxes: true });
  });
});

describe('reconciledInfoIsWithhold', () => {
  test('the row flag is the move decision', () => {
    // models/account_move.py:123-126.
    expect(reconciledInfoIsWithhold(true)).toBe(true);
    expect(reconciledInfoIsWithhold(false)).toBe(false);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  prepareWithholdingAmlValues,
  prepareWithholdingBaseLine,
  type WithholdingAmlTaxLine,
} from '@odoo/addon-l10n-account-withholding-tax';
import type { BaseLineWithDetails, TaxRepGroupingKey } from '@odoo/pkg-tax';

import { currency, withholdingTax } from './fixtures';

const wth = withholdingTax({ id: 7, amount: -10, includeBaseAmount: true });

const details = {
  rawTotalExcludedCurrency: 0,
  rawTotalExcluded: 0,
  rawTotalIncludedCurrency: 0,
  rawTotalIncluded: 0,
  totalExcludedCurrency: 0,
  totalExcluded: 0,
  totalIncludedCurrency: 0,
  totalIncluded: 0,
  deltaTotalExcludedCurrency: 0,
  deltaTotalExcluded: 0,
  taxesData: [],
} as const;

const baseLine = (overrides: Partial<BaseLineWithDetails> = {}): BaseLineWithDetails => ({
  id: 1,
  priceUnit: 1000,
  quantity: 1,
  taxes: [wth],
  currency: currency(2),
  rate: 1,
  accountId: 50,
  partnerId: 7,
  analyticDistribution: null,
  taxDetails: details,
  ...overrides,
});

const repKey = (overrides: Partial<TaxRepGroupingKey> = {}): TaxRepGroupingKey => ({
  key: 'rep',
  partnerId: 7,
  currencyId: 2,
  analyticDistribution: null,
  accountId: 50,
  taxIds: [7],
  taxRepartitionLineId: 70,
  groupTaxId: null,
  taxTagIds: [],
  keepZeroLine: false,
  ...overrides,
});

const taxLine = (overrides: Partial<WithholdingAmlTaxLine> = {}): WithholdingAmlTaxLine => ({
  name: '0001',
  amountCurrency: 100,
  balance: 100,
  groupingKey: repKey(),
  ...overrides,
});

describe('prepareWithholdingBaseLine', () => {
  // models/account_withholding_line.py:311-346.
  const values = {
    id: 5,
    name: '0001',
    baseAmount: 1000,
    amount: 100,
    tax: wth,
    currency: currency(2),
    companyCurrency: currency(1),
    accountId: 10,
    paymentType: 'inbound' as const,
    isRefund: false,
    conversionRate: 2,
    partnerId: 7,
  };

  test('an inbound line is signed +1 and converts the manual amounts', () => {
    const result = prepareWithholdingBaseLine(values);
    expect(result.baseLine).toEqual({
      id: 5,
      priceUnit: 1000,
      quantity: 1,
      taxes: [wth],
      currency: currency(2),
      rate: 2,
      isRefund: false,
      accountId: 10,
      partnerId: 7,
      calculateWithholdingTaxes: true,
    });
    expect(result.sign).toBe(1);
    expect(result.computationKey).toBe('5');
    expect(result.manualTaxLineName).toBe('0001');
    expect(result.manualTotalExcludedCurrency).toBe(1000);
    expect(result.manualTotalExcluded).toBe(500);
    expect(result.manualTaxAmounts).toEqual({
      '7': {
        baseAmountCurrency: 1000,
        baseAmount: 500,
        taxAmountCurrency: -100,
        taxAmount: -50,
      },
    });
  });

  test('an outbound line is signed -1', () => {
    expect(prepareWithholdingBaseLine({ ...values, paymentType: 'outbound' }).sign).toBe(-1);
  });

  test('a zero rate makes the company amounts zero', () => {
    const result = prepareWithholdingBaseLine({ ...values, conversionRate: 0 });
    expect(result.manualTotalExcluded).toBe(0);
    expect(result.manualTaxAmounts['7']).toEqual({
      baseAmountCurrency: 1000,
      baseAmount: 0,
      taxAmountCurrency: -100,
      taxAmount: 0,
    });
  });

  test('the company amounts are rounded at the company currency', () => {
    const result = prepareWithholdingBaseLine({
      ...values,
      baseAmount: 1000.005,
      conversionRate: 2,
    });
    expect(result.manualTotalExcluded).toBe(500);
  });
});

describe('prepareWithholdingAmlValues', () => {
  // models/account_withholding_line.py:348-427.
  const baseValues = {
    taxLines: [taxLine()],
    baseLines: [baseLine({ id: 1 }), baseLine({ id: 2 })],
    baseLineUpdates: [
      { baseLineId: 1, taxTagIds: [], amountCurrency: 1000, balance: 1000 },
      { baseLineId: 2, taxTagIds: [], amountCurrency: 500, balance: 500 },
    ],
    partnerId: 7,
    recordNames: new Map([
      [1, 'INV/1'],
      [2, 'INV/2'],
    ]),
  };

  test('tax lines are negated and named, base lines aggregate, the counterpart mirrors them', () => {
    const result = prepareWithholdingAmlValues(baseValues);
    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({
      kind: 'tax',
      name: 'WH Tax: 0001',
      amountCurrency: -100,
      balance: -100,
      partnerId: 7,
    });
    expect(result[1]).toMatchObject({
      kind: 'base',
      name: 'WH Base: INV/1, INV/2',
      amountCurrency: 1500,
      balance: 1500,
      partnerId: 7,
      analyticDistribution: null,
    });
    expect(result[2]).toMatchObject({
      kind: 'counterpart',
      name: 'WH Base Counterpart: INV/1, INV/2',
      amountCurrency: -1500,
      balance: -1500,
      analyticDistribution: null,
    });
    expect(result[1]!.groupingKey.taxIds).toEqual([7]);
  });

  test('a tax line without a name is named WH Tax', () => {
    const result = prepareWithholdingAmlValues({
      ...baseValues,
      taxLines: [taxLine({ name: null })],
    });
    expect(result[0]).toMatchObject({ kind: 'tax', name: 'WH Tax' });
  });

  test('without record names the base lines are unnamed', () => {
    const result = prepareWithholdingAmlValues({ ...baseValues, recordNames: undefined });
    expect(result[1]).toMatchObject({ name: 'WH Base' });
    expect(result[2]).toMatchObject({ name: 'WH Base Counterpart' });
  });

  test('a different tax tag set separates the base aggregates', () => {
    const result = prepareWithholdingAmlValues({
      ...baseValues,
      baseLineUpdates: [
        { baseLineId: 1, taxTagIds: [], amountCurrency: 1000, balance: 1000 },
        { baseLineId: 2, taxTagIds: [4], amountCurrency: 500, balance: 500 },
      ],
    });
    expect(result.filter((value) => value.kind === 'base')).toHaveLength(2);
    expect(result.filter((value) => value.kind === 'counterpart')).toHaveLength(2);
  });

  test('the analytic distribution of the base is kept, the counterpart has none', () => {
    const result = prepareWithholdingAmlValues({
      ...baseValues,
      baseLines: [baseLine({ id: 1, analyticDistribution: { '3': 50, '4': 50 } })],
      baseLineUpdates: [{ baseLineId: 1, taxTagIds: [], amountCurrency: 1000, balance: 1000 }],
    });
    expect(result[1]!.kind === 'base' && result[1]!.analyticDistribution).toEqual({
      '3': 50,
      '4': 50,
    });
    expect(result[2]!.kind === 'counterpart' && result[2]!.analyticDistribution).toBeNull();
  });

  test('a translation hook receives the msgid and its values', () => {
    const calls: [string, Record<string, unknown>][] = [];
    prepareWithholdingAmlValues({
      ...baseValues,
      translate: (msgid, values) => {
        calls.push([msgid, values]);
        return `[${msgid}]`;
      },
    });
    expect(calls.map(([msgid]) => msgid)).toEqual([
      'WH Tax: %(name)s',
      'WH Base: %(names)s',
      'WH Base Counterpart: %(names)s',
    ]);
    expect(calls[0]![1]).toEqual({ name: '0001' });
  });

  test('an update whose base line is missing fails loudly', () => {
    expect(() =>
      prepareWithholdingAmlValues({
        ...baseValues,
        baseLineUpdates: [{ baseLineId: 99, taxTagIds: [], amountCurrency: 1, balance: 1 }],
      }),
    ).toThrow('no base line 99');
  });
});

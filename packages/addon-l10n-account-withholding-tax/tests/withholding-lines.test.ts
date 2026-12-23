import { describe, expect, test } from 'bun:test';

import {
  prepareWithholdingLinesCommands,
  withholdingGroupingKey,
  type ExistingWithholdingLine,
} from '@odoo/addon-l10n-account-withholding-tax';
import type { BaseLineInput } from '@odoo/pkg-tax';

import { company, currency, tax, taxGroup, withholdingTax } from './fixtures';

const wth = withholdingTax({ id: 7, amount: -10, includeBaseAmount: true });
const taxNames = new Map([[7, '10% WTH']]);

const baseLine = (overrides: Partial<BaseLineInput> = {}): BaseLineInput => ({
  id: 1,
  priceUnit: 1000,
  quantity: 1,
  taxes: [wth],
  currency: currency(2),
  rate: 1,
  accountId: 10,
  analyticDistribution: { '3': 50, '4': 50 },
  ...overrides,
});

const existing = (
  overrides: Partial<ExistingWithholdingLine['groupingKey']> = {},
  id = 100,
): ExistingWithholdingLine => ({
  id,
  groupingKey: {
    name: '10% WTH',
    analyticDistribution: { '3': 50, '4': 50 },
    accountId: 50,
    taxId: 7,
    skip: false,
    currencyId: 2,
    ...overrides,
  },
});

const values = (
  overrides: Partial<Parameters<typeof prepareWithholdingLinesCommands>[0]> = {},
) => ({
  baseLines: [baseLine()],
  company: company(),
  existingLines: [] as ExistingWithholdingLine[],
  withholdingBaseAccountId: 50,
  taxNames,
  ...overrides,
});

describe('withholdingGroupingKey', () => {
  test('keys compare by value, analytic distribution entry order included', () => {
    // models/account_withholding_line.py:440-451, frozendict equality.
    const left = withholdingGroupingKey({
      name: 'A',
      analyticDistribution: { '3': 50, '4': 50 },
      accountId: 1,
      taxId: 2,
      skip: false,
      currencyId: 3,
    });
    const right = withholdingGroupingKey({
      name: 'A',
      analyticDistribution: { '4': 50, '3': 50 },
      accountId: 1,
      taxId: 2,
      skip: false,
      currencyId: 3,
    });
    expect(left.key).toBe(right.key);
    expect(withholdingGroupingKey({ ...right, name: 'B' }).key).not.toBe(left.key);
    expect(withholdingGroupingKey({ ...right, skip: true }).key).not.toBe(left.key);
  });
});

describe('prepareWithholdingLinesCommands', () => {
  test('a missing line is created with the withholding amounts and the company base account', () => {
    // models/account_withholding_line.py:453-537.
    expect(prepareWithholdingLinesCommands(values())).toEqual([
      {
        type: 'create',
        values: {
          name: '10% WTH',
          taxId: 7,
          analyticDistribution: { '3': 50, '4': 50 },
          accountId: 50,
          sourceBaseAmountCurrency: 1000,
          sourceBaseAmount: 1000,
          sourceTaxAmountCurrency: 100,
          sourceTaxAmount: 100,
          sourceTaxId: 7,
          sourceCurrencyId: 2,
        },
      },
    ]);
  });

  test('the base account falls back to the base line account', () => {
    const [command] = prepareWithholdingLinesCommands(
      values({ withholdingBaseAccountId: null, existingLines: [existing({ accountId: 10 })] }),
    );
    expect(command).toEqual({
      type: 'update',
      id: 100,
      values: {
        sourceBaseAmountCurrency: 1000,
        sourceBaseAmount: 1000,
        sourceTaxAmountCurrency: 100,
        sourceTaxAmount: 100,
      },
    });
  });

  test('an existing line is updated, not created', () => {
    expect(prepareWithholdingLinesCommands(values({ existingLines: [existing()] }))).toEqual([
      {
        type: 'update',
        id: 100,
        values: {
          sourceBaseAmountCurrency: 1000,
          sourceBaseAmount: 1000,
          sourceTaxAmountCurrency: 100,
          sourceTaxAmount: 100,
        },
      },
    ]);
  });

  test('duplicate existing lines keep the first and delete the others', () => {
    const commands = prepareWithholdingLinesCommands(
      values({ existingLines: [existing({}, 100), existing({}, 101), existing({}, 102)] }),
    );
    expect(commands).toEqual([
      { type: 'delete', id: 101 },
      { type: 'delete', id: 102 },
      {
        type: 'update',
        id: 100,
        values: {
          sourceBaseAmountCurrency: 1000,
          sourceBaseAmount: 1000,
          sourceTaxAmountCurrency: 100,
          sourceTaxAmount: 100,
        },
      },
    ]);
  });

  test('a line whose grouping key disappeared is deleted', () => {
    expect(
      prepareWithholdingLinesCommands(
        values({ existingLines: [existing({ name: 'old name' }, 100)] }),
      ),
    ).toEqual([
      {
        type: 'create',
        values: {
          name: '10% WTH',
          taxId: 7,
          analyticDistribution: { '3': 50, '4': 50 },
          accountId: 50,
          sourceBaseAmountCurrency: 1000,
          sourceBaseAmount: 1000,
          sourceTaxAmountCurrency: 100,
          sourceTaxAmount: 100,
          sourceTaxId: 7,
          sourceCurrencyId: 2,
        },
      },
      { type: 'delete', id: 100 },
    ]);
  });

  test('a manual tax line name wins over the tax name', () => {
    const [command] = prepareWithholdingLinesCommands(
      values({ manualTaxLineNames: new Map([[1, 'MANUAL']]) }),
    );
    expect(command).toMatchObject({ type: 'create', values: { name: 'MANUAL' } });
  });

  test('non-withholding taxes produce no withholding command', () => {
    const vat = tax({ id: 8, amount: 15 });
    expect(
      prepareWithholdingLinesCommands({
        ...values(),
        baseLines: [baseLine({ taxes: [vat] })],
      }),
    ).toEqual([]);
  });

  test('a withholding tax inside a group is still managed', () => {
    const commands = prepareWithholdingLinesCommands({
      ...values(),
      baseLines: [baseLine({ taxes: [taxGroup([withholdingTax({ id: 9, amount: -5 })])] })],
      taxNames: new Map([[9, '5% WTH']]),
    });
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({
      type: 'create',
      values: { name: '5% WTH', taxId: 9, sourceTaxAmountCurrency: 50 },
    });
  });

  test('two base lines with the same grouping key are aggregated', () => {
    const commands = prepareWithholdingLinesCommands({
      ...values(),
      baseLines: [baseLine({ id: 1 }), baseLine({ id: 2, priceUnit: 500 })],
    });
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({
      type: 'create',
      values: { sourceBaseAmountCurrency: 1500, sourceTaxAmountCurrency: 150 },
    });
  });

  test('two base lines with different analytic distributions make two lines', () => {
    const commands = prepareWithholdingLinesCommands({
      ...values(),
      baseLines: [
        baseLine({ id: 1 }),
        baseLine({ id: 2, analyticDistribution: { '3': 25, '4': 75 } }),
      ],
    });
    expect(commands).toHaveLength(2);
  });
});

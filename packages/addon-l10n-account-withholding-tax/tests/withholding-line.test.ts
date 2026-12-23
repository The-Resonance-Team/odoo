import { describe, expect, test } from 'bun:test';

import {
  checkBaseAmount,
  checkWithholdingAccount,
  computeAmount,
  computeBaseAmount,
  computeDefaultAccountId,
  computeOriginalAmounts,
  computePlaceholderType,
  isRefund,
  needUpdatePlaceholders,
  updatePlaceholders,
  type PlaceholderLineValues,
  type WithholdingSequence,
} from '@odoo/addon-l10n-account-withholding-tax';

import { company, currency, withholdingTax } from './fixtures';

const line = (overrides: Partial<PlaceholderLineValues> = {}): PlaceholderLineValues => ({
  id: 1,
  name: null,
  withholdingSequenceId: null,
  placeholderType: 'not_defined',
  previousPlaceholderType: null,
  ...overrides,
});

describe('placeholder type', () => {
  test('a line without name follows its sequence, a named line is given by name', () => {
    // models/account_withholding_line.py:128-143.
    expect(
      computePlaceholderType({
        name: null,
        withholdingSequenceId: 5,
        placeholderType: 'given_by_name',
      }),
    ).toEqual({ placeholderType: 'given_by_sequence', previousPlaceholderType: 'given_by_name' });
    expect(
      computePlaceholderType({
        name: '0008',
        withholdingSequenceId: 5,
        placeholderType: 'given_by_sequence',
      }),
    ).toEqual({ placeholderType: 'given_by_name', previousPlaceholderType: 'given_by_sequence' });
    expect(
      computePlaceholderType({
        name: null,
        withholdingSequenceId: null,
        placeholderType: 'given_by_name',
      }),
    ).toEqual({ placeholderType: 'not_defined', previousPlaceholderType: 'given_by_name' });
  });

  test('an update is only needed when a type changed', () => {
    // models/account_withholding_line.py:436-438.
    expect(needUpdatePlaceholders([])).toBe(false);
    expect(
      needUpdatePlaceholders([
        { placeholderType: 'given_by_sequence', previousPlaceholderType: 'given_by_sequence' },
      ]),
    ).toBe(false);
    expect(
      needUpdatePlaceholders([
        { placeholderType: 'given_by_sequence', previousPlaceholderType: 'given_by_sequence' },
        { placeholderType: 'given_by_name', previousPlaceholderType: 'given_by_sequence' },
      ]),
    ).toBe(true);
  });
});

describe('updatePlaceholders', () => {
  const sequence: WithholdingSequence = {
    numberNextActual: 1,
    getNextChar: (number) => String(number).padStart(4, '0'),
  };
  const sequenceFor = () => sequence;

  test('sequences number their lines in id order', () => {
    // Odoo test_placeholder_computation, first state: 0001 then 0002.
    const updates = updatePlaceholders(
      [
        line({ id: 2, withholdingSequenceId: 5, placeholderType: 'given_by_sequence' }),
        line({ id: 1, withholdingSequenceId: 5, placeholderType: 'given_by_sequence' }),
      ],
      sequenceFor,
    );
    expect(updates.map((update) => [update.id, update.placeholderValue])).toEqual([
      [1, '0001'],
      [2, '0002'],
    ]);
  });

  test('a manually named line loses its placeholder and the sequence restarts', () => {
    // Odoo test_placeholder_computation, after setting line 0's name to 0008.
    const updates = updatePlaceholders(
      [
        line({ id: 1, name: '0008', withholdingSequenceId: 5, placeholderType: 'given_by_name' }),
        line({ id: 2, withholdingSequenceId: 5, placeholderType: 'given_by_sequence' }),
      ],
      sequenceFor,
    );
    // Odoo groups the sorted lines: the named line's False group comes first.
    expect(updates.map((update) => [update.id, update.placeholderValue])).toEqual([
      [1, null],
      [2, '0001'],
    ]);
    expect(updates.every((update) => update.previousPlaceholderType !== undefined)).toBe(true);
  });

  test('resetting the name numbers both lines again', () => {
    // Odoo test_placeholder_computation, after clearing the name.
    const updates = updatePlaceholders(
      [
        line({ id: 1, withholdingSequenceId: 5, placeholderType: 'given_by_sequence' }),
        line({ id: 2, withholdingSequenceId: 5, placeholderType: 'given_by_sequence' }),
      ],
      sequenceFor,
    );
    expect(updates.map((update) => update.placeholderValue)).toEqual(['0001', '0002']);
  });

  test('lines of different sequences number independently', () => {
    const updates = updatePlaceholders(
      [
        line({ id: 1, withholdingSequenceId: 5, placeholderType: 'given_by_sequence' }),
        line({ id: 2, withholdingSequenceId: 6, placeholderType: 'given_by_sequence' }),
        line({ id: 3, withholdingSequenceId: 5, placeholderType: 'given_by_sequence' }),
      ],
      (id) => ({ numberNextActual: id === 5 ? 10 : 20, getNextChar: (n) => String(n) }),
    );
    expect(updates.map((update) => [update.id, update.placeholderValue])).toEqual([
      [1, '10'],
      [3, '11'],
      [2, '20'],
    ]);
  });
});

describe('computeOriginalAmounts', () => {
  // models/account_withholding_line.py:145-210.
  const base = {
    sourceCurrencyId: null as number | null,
    sourceBaseAmountCurrency: 0,
    sourceBaseAmount: 0,
    sourceTaxAmountCurrency: 0,
    sourceTaxAmount: 0,
    comodelCurrency: currency(2),
    comodelCompanyCurrency: currency(1),
    baseAmount: 1000,
    tax: withholdingTax({ id: 7, amount: -10, includeBaseAmount: false }),
    company: company(),
    conversionRate: () => 2,
  };

  test('without a source currency the tax is computed from the base', () => {
    expect(computeOriginalAmounts(base)).toEqual({
      originalBaseAmount: 1000,
      originalTaxAmount: 100,
    });
  });

  test('without a source currency and without tax the tax amount is zero', () => {
    expect(computeOriginalAmounts({ ...base, tax: null }).originalTaxAmount).toBe(0);
  });

  test('a source in the line currency needs no conversion', () => {
    expect(
      computeOriginalAmounts({
        ...base,
        sourceCurrencyId: 2,
        sourceBaseAmountCurrency: 111.111,
        sourceTaxAmountCurrency: 11.111,
      }),
    ).toEqual({ originalBaseAmount: 111.11, originalTaxAmount: 11.11 });
  });

  test('a foreign source converted to the company currency uses the source currency amounts', () => {
    expect(
      computeOriginalAmounts({
        ...base,
        comodelCurrency: null,
        sourceCurrencyId: 3,
        sourceBaseAmountCurrency: 100,
        sourceTaxAmountCurrency: 10,
        sourceBaseAmount: 999,
        sourceTaxAmount: 99,
        conversionRate: (from, to) => {
          expect([from, to]).toEqual([3, 1]);
          return 2;
        },
      }),
    ).toEqual({ originalBaseAmount: 200, originalTaxAmount: 20 });
  });

  test('any other case converts the company amounts to the line currency', () => {
    expect(
      computeOriginalAmounts({
        ...base,
        comodelCurrency: currency(4),
        sourceCurrencyId: 1,
        sourceBaseAmountCurrency: 100,
        sourceTaxAmountCurrency: 10,
        sourceBaseAmount: 50,
        sourceTaxAmount: 5,
        conversionRate: (from, to) => {
          expect([from, to]).toEqual([1, 4]);
          return 3;
        },
      }),
    ).toEqual({ originalBaseAmount: 150, originalTaxAmount: 15 });
  });
});

describe('base and tax amounts', () => {
  test('the paid factor prorates the original base, only with a source currency', () => {
    // models/account_withholding_line.py:212-223.
    const values = {
      sourceCurrencyId: 2,
      originalBaseAmount: 100.5,
      percentagePaidFactor: 0.5,
      lineCurrency: currency(2),
      baseAmount: 999,
    };
    expect(computeBaseAmount(values)).toBe(50.25);
    expect(computeBaseAmount({ ...values, sourceCurrencyId: null })).toBe(999);
  });

  test('the amount follows the base over the original base', () => {
    // models/account_withholding_line.py:225-236.
    expect(
      computeAmount({
        originalBaseAmount: 1000,
        originalTaxAmount: 100,
        baseAmount: 500,
        lineCurrency: currency(2),
      }),
    ).toBe(50);
    expect(
      computeAmount({
        originalBaseAmount: 0,
        originalTaxAmount: 100,
        baseAmount: 500,
        lineCurrency: currency(2),
      }),
    ).toBe(0);
  });

  test('the account defaults to the company withholding base account', () => {
    // models/account_withholding_line.py:238-245.
    expect(computeDefaultAccountId(11, 22)).toBe(11);
    expect(computeDefaultAccountId(null, 22)).toBe(22);
    expect(computeDefaultAccountId(null, null)).toBeNull();
  });
});

describe('constraints', () => {
  test('the base must be above zero at the currency rounding', () => {
    // models/account_withholding_line.py:293-298.
    const message = 'The base amount of a withholding tax line must be above 0.';
    expect(checkBaseAmount(-1, 0.01)).toBe(message);
    expect(checkBaseAmount(0, 0.01)).toBe(message);
    // compare_amounts rounds first: 0.004 is zero at 0.01.
    expect(checkBaseAmount(0.004, 0.01)).toBe(message);
    expect(checkBaseAmount(0.01, 0.01)).toBeNull();
  });

  test('the account cannot be a liquidity account nor the transfer account', () => {
    // models/account_withholding_line.py:300-305.
    const values = { accountId: 11, accountDisplayName: 'Bank' };
    const message = 'The account "Bank" is not valid to use on withholding lines.';
    expect(checkWithholdingAccount(values, [11, 12], 99)).toBe(message);
    expect(checkWithholdingAccount(values, [12], 11)).toBe(message);
    expect(checkWithholdingAccount(values, [12], 99)).toBeNull();
    expect(checkWithholdingAccount({ accountId: null, accountDisplayName: '' }, [], null)).toBe(
      'The account "" is not valid to use on withholding lines.',
    );
  });
});

describe('isRefund', () => {
  test('a sale withholding on an outbound payment or a purchase one on an inbound payment is a refund', () => {
    // models/account_withholding_line.py:547-555.
    expect(isRefund({ typeTaxUse: 'sale', comodelPaymentType: 'outbound' })).toBe(true);
    expect(isRefund({ typeTaxUse: 'purchase', comodelPaymentType: 'inbound' })).toBe(true);
    expect(isRefund({ typeTaxUse: 'sale', comodelPaymentType: 'inbound' })).toBe(false);
    expect(isRefund({ typeTaxUse: 'purchase', comodelPaymentType: 'outbound' })).toBe(false);
    expect(isRefund({ typeTaxUse: 'none', comodelPaymentType: 'inbound' })).toBe(false);
  });
});

// The hook seams of the document computation are internal (lib/hooks.ts, not exported); these tests check
// their Odoo defaults through the entry points: `_prepare_base_line_for_taxes_computation`'s fallbacks, the
// `filter_tax_function` built from `excludedTaxIds`, and the accounting grouping keys
// (account_tax.py:2341-2389) with Python truthiness for ids.
import { describe, expect, test } from 'bun:test';

import {
  addAccountingDataInBaseLinesTaxDetails,
  type BaseLineInput,
  type TaxInput,
} from '@odoo/pkg-tax';

import { company, percentTax, populateDocument, USD } from './document-helpers';
import { forDocument } from './repartition-fixtures';

const PER_LINE = company('round_per_line');

// A base line and a tax line per document type; the tax line has `account`, or none.
const lines = (
  account: string | number | null,
  useInTaxClosing: boolean,
): TaxInput['repartitionLines'] => [
  ...forDocument('invoice', [
    { id: 1, factorPercent: 100, repartitionType: 'base' },
    { id: 2, factorPercent: 100, repartitionType: 'tax', accountId: account, useInTaxClosing },
  ]),
  ...forDocument('refund', [
    { id: 3, factorPercent: 100, repartitionType: 'base' },
    { id: 4, factorPercent: 100, repartitionType: 'tax', accountId: account, useInTaxClosing },
  ]),
];

const keyOf = (line: Partial<BaseLineInput>, tax: TaxInput) => {
  const [withData] = addAccountingDataInBaseLinesTaxDetails(
    populateDocument([{ priceUnit: 100, taxes: [tax], ...line }], PER_LINE),
    PER_LINE,
  );
  const { key: _key, ...fields } = withData!.taxDetails.taxesData[0]!.taxRepsData![0]!.groupingKey;
  return fields;
};

describe('default prepareBaseLine', () => {
  test('a zero price, quantity or discount is +0 and a zero rate is 1.0', () => {
    const [line] = populateDocument(
      [{ priceUnit: -0, quantity: -0, discount: -0, rate: 0, taxes: [percentTax(1, 10)] }],
      PER_LINE,
    );
    expect(Object.is(line!.priceUnit, 0)).toBe(true);
    expect(Object.is(line!.quantity, 0)).toBe(true);
    expect(Object.is(line!.discount, 0)).toBe(true);
    expect(line!.rate).toBe(1.0);
  });
});

describe('default filterTax', () => {
  test('drops the excluded taxes, also inside a group', () => {
    const group = {
      id: 3,
      sequence: 1,
      amountType: 'group' as const,
      children: [percentTax(1, 10), percentTax(2, 5)],
    };
    const [line] = populateDocument(
      [{ priceUnit: 100, taxes: [group], excludedTaxIds: [2] }],
      PER_LINE,
    );
    expect(line!.taxDetails.taxesData.map((d) => d.tax.id)).toEqual([1]);
  });
});

describe('default grouping keys', () => {
  test('the base line fields, and the account of the repartition line', () => {
    expect(
      keyOf(
        { partnerId: 'partner_1', accountId: 'acc_income', analyticDistribution: { ana_1: 100 } },
        percentTax(1, 10, { repartitionLines: lines('acc_tax', true) }),
      ),
    ).toEqual({
      taxRepartitionLineId: 2,
      partnerId: 'partner_1',
      currencyId: USD.id,
      groupTaxId: null,
      // A tax line used in the tax closing drops the analytic distribution unless the tax is analytic.
      analyticDistribution: null,
      accountId: 'acc_tax',
      taxIds: [],
      taxTagIds: [],
      keepZeroLine: false,
    });
  });

  test('a falsy account id (0) falls through to the base line account, like `or` in Python', () => {
    expect(
      keyOf({ accountId: 'acc_income' }, percentTax(1, 10, { repartitionLines: lines(0, false) }))
        .accountId,
    ).toBe('acc_income');
  });

  test('the analytic distribution stays for an analytic tax or a line out of the tax closing', () => {
    const distribution = { ana_1: 60, ana_2: 40 };
    const analytic = percentTax(1, 10, {
      analytic: true,
      repartitionLines: lines('acc_tax', true),
    });
    const notClosing = percentTax(1, 10, { repartitionLines: lines('acc_tax', false) });
    expect(keyOf({ analyticDistribution: distribution }, analytic).analyticDistribution).toEqual(
      distribution,
    );
    expect(keyOf({ analyticDistribution: distribution }, notClosing).analyticDistribution).toEqual(
      distribution,
    );
  });
});

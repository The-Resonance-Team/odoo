import { describe, expect, test } from 'bun:test';

import {
  commonBaseLineDetailsValues,
  resolveLineVat,
  sumClassificationValues,
  vatCategoryForTax,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_move.py and
// account_tax.py (Odoo 20), with expected values from
// tests/test_mydata_invoice.py and tests/test_files/from_odoo/mydata_invoice.xml.

describe('vatCategoryForTax (account_tax.py:16-26)', () => {
  test('maps the standard Greek VAT rates', () => {
    expect(vatCategoryForTax({ amount: 24 })).toBe(1);
    expect(vatCategoryForTax({ amount: 13 })).toBe(2);
    expect(vatCategoryForTax({ amount: 6 })).toBe(3);
    expect(vatCategoryForTax({ amount: 17 })).toBe(4);
    expect(vatCategoryForTax({ amount: 9 })).toBe(5);
    expect(vatCategoryForTax({ amount: 4 })).toBe(6);
    expect(vatCategoryForTax({ amount: 3 })).toBe(9);
    expect(vatCategoryForTax({ amount: 0 })).toBe(7);
  });

  test('only the 4% article 31 taxes are category 10 (Odoo test)', () => {
    // test_mydata_article_31_vat_categories expects [6, 10, 9] for 4%, 4% art31, 3% art31:
    // only the 4% article 31 taxes are in Odoo's article_31_4_taxes set.
    expect(vatCategoryForTax({ amount: 4, isArticle31Vat4Tax: true })).toBe(10);
    expect(vatCategoryForTax({ amount: 3 })).toBe(9);
  });

  test('the amount is truncated like int()', () => {
    expect(vatCategoryForTax({ amount: 24.9 })).toBe(1);
  });

  test('an unknown amount raises', () => {
    expect(() => vatCategoryForTax({ amount: 12 })).toThrow(RangeError);
  });
});

describe('resolveLineVat (account_move.py:444-470)', () => {
  test('a taxed line takes the tax category', () => {
    expect(resolveLineVat({ hasTaxes: true, invType: '1.1', taxAmount: 24 })).toEqual({
      vatCategory: 1,
      vatExemptionCategory: '',
    });
  });

  test('no tax keeps category 8', () => {
    expect(resolveLineVat({ hasTaxes: false, invType: '1.1' })).toEqual({
      vatCategory: 8,
      vatExemptionCategory: '',
    });
  });

  test('VAT-exempt invoice types keep category 8', () => {
    expect(resolveLineVat({ hasTaxes: true, invType: '3.1', taxAmount: 24 })).toEqual({
      vatCategory: 8,
      vatExemptionCategory: '',
    });
  });

  test('a zero tax is category 7 with the exemption category', () => {
    expect(
      resolveLineVat({
        hasTaxes: true,
        invType: '1.1',
        taxAmount: 0,
        taxExemptionCategory: '3',
      }),
    ).toEqual({ vatCategory: 7, vatExemptionCategory: '3' });
    expect(resolveLineVat({ hasTaxes: true, invType: '1.1', taxAmount: 0 })).toEqual({
      vatCategory: 7,
      vatExemptionCategory: '',
    });
  });

  test('types with VAT category 8 turn category 7 into 8', () => {
    expect(
      resolveLineVat({
        hasTaxes: true,
        invType: '8.1',
        taxAmount: 0,
        taxExemptionCategory: '3',
      }),
    ).toEqual({ vatCategory: 8, vatExemptionCategory: '' });
  });
});

describe('commonBaseLineDetailsValues (account_move.py:359-389)', () => {
  test('income categories go to icls', () => {
    expect(
      commonBaseLineDetailsValues({
        clsCategory: 'category1_1',
        clsType: 'E3_561_001',
        netAmount: 1000,
      }),
    ).toEqual({
      ecls: [],
      icls: [{ category: 'category1_1', type: 'E3_561_001', amount: 1000 }],
    });
  });

  test('expense categories go to ecls', () => {
    expect(
      commonBaseLineDetailsValues({
        clsCategory: 'category2_1',
        clsType: 'E3_102_001',
        netAmount: 800,
      }),
    ).toEqual({
      ecls: [{ category: 'category2_1', type: 'E3_102_001', amount: 800 }],
      icls: [],
    });
  });

  test('a VAT classification is appended with an empty category', () => {
    expect(
      commonBaseLineDetailsValues({
        clsCategory: 'category2_4',
        clsType: 'E3_585_005',
        clsVat: 'VAT_361',
        netAmount: 100,
      }).ecls,
    ).toEqual([
      { category: 'category2_4', type: 'E3_585_005', amount: 100 },
      { category: '', type: 'VAT_361', amount: 100 },
    ]);
  });

  test('an X-prefixed type loses the prefix', () => {
    expect(
      commonBaseLineDetailsValues({
        clsCategory: 'category1_1',
        clsType: 'XE3_106',
        netAmount: 10,
      }).icls,
    ).toEqual([{ category: 'category1_1', type: 'E3_106', amount: 10 }]);
  });

  test('no category yields no entries', () => {
    expect(commonBaseLineDetailsValues({ clsCategory: null, netAmount: 10 })).toEqual({
      ecls: [],
      icls: [],
    });
  });
});

describe('sumClassificationValues (account_move.py:391-442)', () => {
  test('summarizes the invoice fixture lines (mydata_invoice.xml)', () => {
    const details = [
      {
        icls: [{ category: 'category1_1', type: 'E3_561_001', amount: 1000 }],
        ecls: [],
      },
      {
        icls: [{ category: 'category1_3', type: 'E3_561_002', amount: 200 }],
        ecls: [],
      },
    ];
    expect(sumClassificationValues(details)).toEqual({
      summaryIcls: [
        { category: 'category1_1', type: 'E3_561_001', amount: 1000 },
        { category: 'category1_3', type: 'E3_561_002', amount: 200 },
      ],
      summaryEcls: [],
    });
  });

  test('aggregates equal category and type in first-seen order', () => {
    const details = [
      {
        icls: [{ category: 'category1_1', type: 'E3_561_001', amount: 100 }],
        ecls: [{ category: 'category2_1', type: 'E3_102_001', amount: 5 }],
      },
      {
        icls: [
          { category: 'category1_3', type: 'E3_561_002', amount: 7 },
          { category: 'category1_1', type: 'E3_561_001', amount: 50 },
        ],
        ecls: [{ category: 'category2_1', type: 'E3_102_001', amount: 6 }],
      },
    ];
    expect(sumClassificationValues(details)).toEqual({
      summaryIcls: [
        { category: 'category1_1', type: 'E3_561_001', amount: 150 },
        { category: 'category1_3', type: 'E3_561_002', amount: 7 },
      ],
      summaryEcls: [{ category: 'category2_1', type: 'E3_102_001', amount: 11 }],
    });
  });

  test('an empty detail list yields empty summaries', () => {
    expect(sumClassificationValues([])).toEqual({ summaryIcls: [], summaryEcls: [] });
  });
});

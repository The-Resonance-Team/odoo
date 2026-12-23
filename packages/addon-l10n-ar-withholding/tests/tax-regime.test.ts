import { describe, expect, test } from 'bun:test';

import {
  EARNINGS_TAX_TYPES,
  checkWithholdingTaxTypeAlignment,
  cleanRegimeVals,
  isEarningsRegime,
  type WithholdingTaxAlignmentValues,
} from '@odoo/addon-l10n-ar-withholding';

const baseTax: WithholdingTaxAlignmentValues = {
  countryCode: 'AR',
  isWithholdingTax: true,
  withholdingTaxType: 'earnings',
  scaleId: null,
  typeTaxUse: 'purchase',
  arcaCode: '35',
  displayName: 'Test Profits WTH regimen 35',
};

describe('earnings regimes', () => {
  test('EARNINGS_TAX_TYPES is the Odoo tuple', () => {
    expect(EARNINGS_TAX_TYPES).toEqual(['earnings', 'earnings_scale']);
  });

  test('isEarningsRegime reads the two earnings types only', () => {
    expect(isEarningsRegime('earnings')).toBe(true);
    expect(isEarningsRegime('earnings_scale')).toBe(true);
    expect(isEarningsRegime('iibb_untaxed')).toBe(false);
    expect(isEarningsRegime('iibb_total')).toBe(false);
    expect(isEarningsRegime(null)).toBe(false);
    expect(isEarningsRegime(false)).toBe(false);
  });
});

describe('withholding tax type alignment', () => {
  test('non-AR taxes are not checked', () => {
    expect(
      checkWithholdingTaxTypeAlignment({
        ...baseTax,
        countryCode: 'UY',
        isWithholdingTax: false,
      }),
    ).toBeNull();
  });

  test('a regime on a tax that does not withhold is refused', () => {
    expect(
      checkWithholdingTaxTypeAlignment({
        ...baseTax,
        isWithholdingTax: false,
        withholdingTaxType: 'iibb_untaxed',
      }),
    ).toBe(
      'A tax cannot have an Argentine Withhold Type if it is not a withholding tax. Please, check the Withhold checkbox.',
    );
  });

  test('an earnings scale needs its scale', () => {
    // Odoo test_earnings_scale_tax_requires_a_scale.
    expect(
      checkWithholdingTaxTypeAlignment({
        ...baseTax,
        withholdingTaxType: 'earnings_scale',
        scaleId: null,
      }),
    ).toBe(
      'The tax Test Profits WTH regimen 35 withholds according to an earnings scale, please set the scale it uses.',
    );
    expect(
      checkWithholdingTaxTypeAlignment({
        ...baseTax,
        withholdingTaxType: 'earnings_scale',
        scaleId: 9n,
      }),
    ).toBeNull();
  });

  test('an earnings regime withheld on purchases needs its ARCA code', () => {
    expect(checkWithholdingTaxTypeAlignment({ ...baseTax, arcaCode: null })).toBe(
      'The earnings tax type must have an ARCA Code.',
    );
    expect(
      checkWithholdingTaxTypeAlignment({
        ...baseTax,
        withholdingTaxType: 'earnings_scale',
        scaleId: 9n,
        arcaCode: null,
      }),
    ).toBe('The earnings tax type must have an ARCA Code.');
  });

  test('sale earnings and IIBB taxes may have no ARCA code', () => {
    expect(
      checkWithholdingTaxTypeAlignment({
        ...baseTax,
        typeTaxUse: 'sale',
        arcaCode: null,
      }),
    ).toBeNull();
    expect(
      checkWithholdingTaxTypeAlignment({
        ...baseTax,
        withholdingTaxType: 'iibb_untaxed',
        arcaCode: null,
      }),
    ).toBeNull();
  });

  test('the first failing condition wins', () => {
    expect(
      checkWithholdingTaxTypeAlignment({
        ...baseTax,
        isWithholdingTax: false,
        withholdingTaxType: 'earnings_scale',
        scaleId: null,
        arcaCode: null,
      }),
    ).toBe(
      'A tax cannot have an Argentine Withhold Type if it is not a withholding tax. Please, check the Withhold checkbox.',
    );
  });
});

describe('cleaning saved regime values', () => {
  test('a tax that no longer withholds levies for no regime', () => {
    // Odoo test_withholding_reset_when_no_longer_withholding.
    expect(
      cleanRegimeVals({
        is_withholding_tax: false,
        l10n_ar_withholding_tax_type: 'earnings',
        l10n_ar_code: '110',
      }),
    ).toEqual({
      is_withholding_tax: false,
      l10n_ar_withholding_tax_type: false,
      l10n_ar_code: false,
    });
  });

  test('IIBB is not an earnings regime, its ARCA code means nothing', () => {
    // Odoo test_withholding_regime_reset_on_save.
    expect(
      cleanRegimeVals({
        is_withholding_tax: true,
        l10n_ar_withholding_tax_type: 'iibb_untaxed',
        l10n_ar_code: '110',
      }),
    ).toEqual({
      is_withholding_tax: true,
      l10n_ar_withholding_tax_type: 'iibb_untaxed',
      l10n_ar_code: false,
    });
  });

  test('a sale tax levies for no purchase regime and keeps the other fields', () => {
    // Odoo test_withholding_regime_reset_on_sale_tax.
    expect(
      cleanRegimeVals({
        l10n_ar_withholding_tax_type: 'earnings',
        type_tax_use: 'sale',
        l10n_ar_code: '35',
        l10n_ar_non_taxable_amount: 7870,
      }),
    ).toEqual({
      l10n_ar_withholding_tax_type: 'earnings',
      type_tax_use: 'sale',
      l10n_ar_code: false,
      l10n_ar_non_taxable_amount: 7870,
    });
  });

  test('a purchase earnings regime keeps its ARCA code', () => {
    expect(
      cleanRegimeVals({
        l10n_ar_withholding_tax_type: 'earnings',
        l10n_ar_code: '35',
      }),
    ).toEqual({ l10n_ar_withholding_tax_type: 'earnings', l10n_ar_code: '35' });
  });

  test('missing values take Odoo vals.get defaults and no key is invented', () => {
    expect(cleanRegimeVals({})).toEqual({});
  });

  test('the input is not mutated', () => {
    const vals = { l10n_ar_withholding_tax_type: 'iibb_total' as const, l10n_ar_code: '9' };
    cleanRegimeVals(vals);
    expect(vals).toEqual({ l10n_ar_withholding_tax_type: 'iibb_total', l10n_ar_code: '9' });
  });
});

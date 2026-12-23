import { describe, expect, test } from 'bun:test';

import {
  combinationInfoTaxExcluded,
  computeShowBothPrices,
  showBothPricesSetting,
  showsBothPrices,
  showsTaxExcludedPrice,
  templatePriceTaxExcluded,
} from '@odoo/addon-l10n-ar-website-sale';
import type { ArPriceDisplayContext } from '@odoo/addon-l10n-ar-website-sale';

import { CURRENCY_ROUNDING, vat10_5Excluded, vat21, vat27Included } from './tax-fixtures';

const AR_TAX_INCLUDED: ArPriceDisplayContext = {
  companyCountryCode: 'AR',
  showBothPrices: true,
  taxDisplay: 'tax_included',
};

const PRICE_INPUT = {
  currencyRounding: CURRENCY_ROUNDING,
  roundingMethod: 'round_per_line',
} as const;

describe('computeShowBothPrices (website.py:14-19)', () => {
  test('defaults to true for an Argentine fiscal country', () => {
    expect(computeShowBothPrices('AR')).toBe(true);
  });

  test('false for another or an unset fiscal country', () => {
    expect(computeShowBothPrices('UY')).toBe(false);
    expect(computeShowBothPrices(null)).toBe(false);
  });
});

describe('showsBothPrices (product_template.py:18-23, :42-47)', () => {
  test('requires the Argentine company, the setting and tax-included display', () => {
    expect(showsBothPrices(AR_TAX_INCLUDED)).toBe(true);
  });

  test('any missing condition hides the second price', () => {
    expect(showsBothPrices({ ...AR_TAX_INCLUDED, companyCountryCode: 'UY' })).toBe(false);
    expect(showsBothPrices({ ...AR_TAX_INCLUDED, showBothPrices: false })).toBe(false);
    expect(showsBothPrices({ ...AR_TAX_INCLUDED, taxDisplay: 'tax_excluded' })).toBe(false);
  });
});

describe('showBothPricesSetting (res_config_settings_views.xml:10)', () => {
  test('shown only for an AR website displaying tax-included line subtotals', () => {
    expect(
      showBothPricesSetting({ countryCode: 'AR', showLineSubtotalsTaxSelection: 'tax_included' }),
    ).toBe(true);
    expect(
      showBothPricesSetting({ countryCode: 'AR', showLineSubtotalsTaxSelection: 'tax_excluded' }),
    ).toBe(false);
    expect(
      showBothPricesSetting({ countryCode: 'UY', showLineSubtotalsTaxSelection: 'tax_included' }),
    ).toBe(false);
  });
});

describe('showsTaxExcludedPrice (views/templates.xml:6, :25)', () => {
  test('a stored price is shown, a zero or missing one is not', () => {
    expect(showsTaxExcludedPrice(1000)).toBe(true);
    expect(showsTaxExcludedPrice(0)).toBe(false);
    expect(showsTaxExcludedPrice(undefined)).toBe(false);
  });
});

describe('templatePriceTaxExcluded (_get_sales_prices, product_template.py:7-34)', () => {
  test('stores the tax-excluded price of the raw pricelist price', () => {
    expect(
      templatePriceTaxExcluded({ rawPricelistPrice: 1000 }, AR_TAX_INCLUDED, {
        ...PRICE_INPUT,
        productTaxes: [vat21],
        taxes: [vat21],
      }),
    ).toBe(1000);
  });

  test('nothing is stored when the display condition does not hold', () => {
    expect(
      templatePriceTaxExcluded(
        { rawPricelistPrice: 1000 },
        { ...AR_TAX_INCLUDED, taxDisplay: 'tax_excluded' },
        {
          ...PRICE_INPUT,
          productTaxes: [vat21],
          taxes: [vat21],
        },
      ),
    ).toBeUndefined();
  });
});

describe('combinationInfoTaxExcluded (_get_additional_combination_info, product_template.py:36-57)', () => {
  const taxes = [vat27Included, vat10_5Excluded];

  test('uses the combination price and its own taxes (test file:78-91)', () => {
    expect(
      combinationInfoTaxExcluded(
        { rawPricelistPrice: 1000, productTaxes: taxes, taxes },
        AR_TAX_INCLUDED,
        PRICE_INPUT,
      ),
    ).toBe(787.4);
  });

  test('nothing is stored when the display condition does not hold', () => {
    expect(
      combinationInfoTaxExcluded(
        { rawPricelistPrice: 1000, productTaxes: taxes, taxes },
        { ...AR_TAX_INCLUDED, companyCountryCode: 'UY' },
        PRICE_INPUT,
      ),
    ).toBeUndefined();
  });
});

import { describe, expect, test } from 'bun:test';

import {
  adaptPriceUnitToAnotherTaxes,
  applyTaxesToPrice,
  isPriceIncluded,
  resolveTaxDisplay,
} from '@odoo/addon-l10n-ar-website-sale';
import type { TaxDisplay } from '@odoo/addon-l10n-ar-website-sale';
import type { GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

import {
  CURRENCY_ROUNDING,
  fixedTax,
  percentTax,
  vat10_5Excluded,
  vat21,
  vat27Included,
} from './tax-fixtures';

function apply(
  price: number,
  productTaxes: readonly TaxInput[],
  taxes: readonly TaxInput[],
  taxDisplay: TaxDisplay,
): number {
  return applyTaxesToPrice({
    price,
    currencyRounding: CURRENCY_ROUNDING,
    productTaxes,
    taxes,
    roundingMethod: 'round_per_line',
    taxDisplay,
  });
}

describe('isPriceIncluded (_is_price_included, account_tax.py:905-925)', () => {
  test('a price-include override wins over the company setting', () => {
    expect(isPriceIncluded(percentTax(1, 21, 'tax_included'))).toBe(true);
    expect(isPriceIncluded(percentTax(1, 21, 'tax_excluded'))).toBe(false);
  });

  test('without an override the company setting decides (:313-319)', () => {
    expect(isPriceIncluded({ ...percentTax(1, 21), companyPriceInclude: 'tax_included' })).toBe(
      true,
    );
    expect(isPriceIncluded(percentTax(1, 21))).toBe(false);
  });

  test('the document tax mode wins over the company setting', () => {
    const tax = { ...percentTax(1, 21), companyPriceInclude: 'tax_included' as const };
    expect(isPriceIncluded(tax, { documentTaxMode: 'tax_excluded' })).toBe(false);
    expect(isPriceIncluded(tax, { documentTaxMode: 'tax_included' })).toBe(true);
  });

  test('the special mode wins over every tax setting', () => {
    expect(
      isPriceIncluded(percentTax(1, 21, 'tax_included'), { specialMode: 'total_excluded' }),
    ).toBe(false);
    expect(
      isPriceIncluded(percentTax(1, 21, 'tax_excluded'), { specialMode: 'total_included' }),
    ).toBe(true);
  });

  test('a negative repartition factor (reverse charge) is never price included', () => {
    const tax: TaxInput = {
      ...percentTax(1, 21, 'tax_included'),
      repartitionLines: [
        { id: 1, factorPercent: 100, repartitionType: 'base', documentType: 'invoice' },
        { id: 2, factorPercent: -100, repartitionType: 'tax', documentType: 'invoice' },
      ],
    };
    expect(isPriceIncluded(tax)).toBe(false);
  });

  test('a group tax carries no price fields: the company setting is an input', () => {
    const group: GroupTaxInput = {
      id: 20,
      sequence: 20,
      amountType: 'group',
      children: [percentTax(21, 21, 'tax_included')],
    };
    expect(isPriceIncluded(group)).toBe(false);
    expect(isPriceIncluded(group, { companyPriceInclude: 'tax_included' })).toBe(true);
    expect(isPriceIncluded(group, { documentTaxMode: 'tax_included' })).toBe(true);
    expect(isPriceIncluded(group, { specialMode: 'total_included' })).toBe(true);
    expect(isPriceIncluded(group, { specialMode: 'total_excluded' })).toBe(false);
  });
});

describe('adaptPriceUnitToAnotherTaxes (account_tax.py:1344-1392)', () => {
  const fixedIncluded = fixedTax(10, 10, 'tax_included');
  const fixedExcluded = fixedTax(11, 10, 'tax_excluded');
  const includeSource = percentTax(12, 21, 'tax_included');
  const includeTarget = percentTax(13, 6, 'tax_included');
  const excludeSource = percentTax(14, 15, 'tax_excluded');
  const excludeTarget = percentTax(15, 21, 'tax_excluded');

  function adapt(
    priceUnit: number,
    originalTaxes: readonly TaxInput[],
    newTaxes: readonly TaxInput[],
  ): number {
    return adaptPriceUnitToAnotherTaxes({
      priceUnit,
      originalTaxes,
      newTaxes,
      currencyRounding: CURRENCY_ROUNDING,
    });
  }

  // Expected values transcribed from account/tests/test_taxes_computation.py
  // :1092-1130.
  test('a fully price-included unit is mapped to the new taxes', () => {
    expect(adapt(121, [includeSource], [includeTarget])).toBe(106);
    expect(adapt(100, [excludeSource], [includeTarget])).toBe(100);
    expect(adapt(121, [includeSource], [excludeTarget])).toBe(100);
    expect(adapt(100, [excludeSource], [excludeTarget])).toBe(100);
    expect(adapt(100, [fixedIncluded, excludeSource], [fixedIncluded, includeTarget])).toBe(100);
    expect(adapt(100, [fixedExcluded, includeSource], [fixedExcluded, excludeTarget])).toBe(100);
  });

  test('tax-set equality ignores order (odoo/orm/models.py:6123-6126)', () => {
    expect(adapt(121, [includeSource, excludeSource], [excludeSource, includeSource])).toBe(121);
  });
});

describe('applyTaxesToPrice (website_sale product_template.py:1228-1264)', () => {
  // Expected values transcribed from
  // l10n_ar_website_sale/tests/test_l10n_ar_website_sale.py:69-150.

  test('single 21% VAT, price excluded (:71-76)', () => {
    expect(apply(1000, [vat21], [vat21], 'total_excluded')).toBe(1000);
    expect(apply(1000, [vat21], [vat21], 'total_included')).toBe(1210);
  });

  test('mixed taxes: 27% included plus 10.5% excluded (:78-91)', () => {
    const taxes = [vat27Included, vat10_5Excluded];
    expect(apply(1000, taxes, taxes, 'total_included')).toBe(1082.68);
    expect(apply(1000, taxes, taxes, 'total_excluded')).toBe(787.4);
  });

  test('variant price extras (:120-150)', () => {
    expect(apply(1100, [vat21], [vat21], 'total_excluded')).toBe(1100);
    expect(apply(1100, [vat21], [vat21], 'total_included')).toBe(1331);
    expect(apply(1200, [vat21], [vat21], 'total_excluded')).toBe(1200);
    expect(apply(1200, [vat21], [vat21], 'total_included')).toBe(1452);
  });

  test('pricelist rules only change the raw price (:93-118)', () => {
    expect(apply(1002, [vat21], [vat21], 'total_excluded')).toBe(1002);
    expect(apply(888, [vat21], [vat21], 'total_excluded')).toBe(888);
  });

  test('no product taxes returns the raw price untouched (:1235-1237)', () => {
    expect(apply(1000, [], [vat21], 'total_included')).toBe(1000);
  });

  test('a fiscal position that maps every tax away keeps the raw base', () => {
    expect(apply(1000, [vat21], [], 'total_included')).toBe(1000);
    expect(apply(1000, [vat21], [], 'total_excluded')).toBe(1000);
  });
});

describe('resolveTaxDisplay (:1260-1263)', () => {
  test('an explicit display wins', () => {
    expect(resolveTaxDisplay('total_excluded', 'tax_included')).toBe('total_excluded');
  });

  test('otherwise the website tax display decides', () => {
    expect(resolveTaxDisplay(null, 'tax_excluded')).toBe('total_excluded');
    expect(resolveTaxDisplay(null, 'tax_included')).toBe('total_included');
    expect(resolveTaxDisplay(null, null)).toBe('total_included');
  });
});

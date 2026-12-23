import type { TaxInput } from '@odoo/pkg-tax';

/** `res.currency.rounding` of the ARS currency used by the shop tests. */
export const CURRENCY_ROUNDING = 0.01;

function baseTax(id: number, amount: number, amountType: 'percent' | 'fixed'): TaxInput {
  return {
    id,
    sequence: id,
    amount,
    amountType,
    includeBaseAmount: false,
    companyPriceInclude: 'tax_excluded',
  };
}

/** A percent tax with an optional `price_include_override`. */
export function percentTax(
  id: number,
  amount: number,
  priceIncludeOverride: 'tax_included' | 'tax_excluded' | null = null,
): TaxInput {
  return { ...baseTax(id, amount, 'percent'), priceIncludeOverride };
}

/** A fixed-amount tax with an optional `price_include_override`. */
export function fixedTax(
  id: number,
  amount: number,
  priceIncludeOverride: 'tax_included' | 'tax_excluded' | null = null,
): TaxInput {
  return { ...baseTax(id, amount, 'fixed'), priceIncludeOverride };
}

/** `ri_tax_vat_21_ventas`, price excluded (test file:71-76). */
export const vat21 = percentTax(1, 21, 'tax_excluded');
/** `ri_tax_vat_27_ventas` with `price_include = True` (test file:80-84). */
export const vat27Included = percentTax(2, 27, 'tax_included');
/** `ri_tax_vat_10_ventas` with `price_include = False` (test file:81-84). */
export const vat10_5Excluded = percentTax(3, 10.5, 'tax_excluded');

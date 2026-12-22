import type { ProductBaseLineInput } from '@odoo/addon-account';
import type { CompanyInput, CurrencyInput, TaxInput } from '@odoo/pkg-tax';

/** Philippine peso, two decimals. */
export const PHP: CurrencyInput = { id: 1, rounding: 0.01, decimalPlaces: 2 };

/** A company whose currency is the peso and that rounds per line. */
export const COMPANY: CompanyInput = {
  currency: PHP,
  taxCalculationRoundingMethod: 'round_per_line',
};

/** A sale tax with Odoo's defaults for the fields the tests do not set. */
export function makeTax(overrides: Partial<TaxInput> & Pick<TaxInput, 'id' | 'amount'>): TaxInput {
  return {
    sequence: 1,
    amountType: 'percent',
    includeBaseAmount: false,
    companyPriceInclude: 'tax_excluded',
    ...overrides,
  };
}

/** A 12% sale tax, price excluded unless the document says otherwise. */
export const standardTax = (id = 12): TaxInput => makeTax({ id, amount: 12 });

/** A 12% sale tax whose price include is forced. */
export const includedTax = (id = 13): TaxInput =>
  makeTax({ id, amount: 12, priceIncludeOverride: 'tax_included' });

/** A 0% VAT-exempt tax. */
export const exemptTax = (id = 14): TaxInput => makeTax({ id, amount: 0 });

/** One invoice line for prepareProductBaseLine / computeMoveLineTotals. */
export function makeProductLine(
  overrides: Partial<ProductBaseLineInput> = {},
): ProductBaseLineInput {
  return {
    id: 1,
    isInvoice: true,
    directionSign: 1,
    invoiceCurrencyRate: 1,
    priceUnit: 100,
    quantity: 1,
    discount: 0,
    amountCurrency: 100,
    balance: 100,
    taxes: [],
    currency: PHP,
    ...overrides,
  };
}

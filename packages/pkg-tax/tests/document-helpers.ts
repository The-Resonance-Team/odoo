// Helpers shared by the document tests: the `init_document` / `populate_document` defaults of
// odoo-old/addons/account/tests/common.py (company currency, rate 1.0, quantity 1.0, no discount).
import {
  computeBaseLinesTaxDetails,
  type BaseLineInput,
  type BaseLineWithDetails,
  type CompanyInput,
  type CurrencyInput,
  type TaxInput,
} from '@odoo/pkg-tax';

export const USD: CurrencyInput = { id: 1, rounding: 0.01, decimalPlaces: 2 };

export const company = (
  method: CompanyInput['taxCalculationRoundingMethod'],
  currency: CurrencyInput = USD,
): CompanyInput => ({ currency, taxCalculationRoundingMethod: method });

/** `percent_tax`: every new tax has sequence 1. */
export const percentTax = (
  id: number,
  amount: number,
  extra: Partial<TaxInput> = {},
): TaxInput => ({
  id,
  sequence: 1,
  amount,
  amountType: 'percent',
  includeBaseAmount: false,
  ...extra,
});

type LineValues = Partial<BaseLineInput> & Pick<BaseLineInput, 'priceUnit' | 'taxes'>;

export function populateDocument(
  lines: readonly LineValues[],
  companyInput: CompanyInput,
  currency: CurrencyInput = companyInput.currency,
  rate = 1.0,
): BaseLineWithDetails[] {
  return computeBaseLinesTaxDetails(
    lines.map((line, id) => ({ id, quantity: 1.0, currency, rate, ...line })),
    companyInput,
  );
}

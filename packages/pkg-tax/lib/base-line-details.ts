// Port of `_add_tax_details_in_base_line` (odoo-old/addons/account/models/account_tax.py:1748-1822):
// the raw tax details of one base line, rounded only for `round_per_line`.
//
// Floating point: `price_unit * (1 - (discount / 100.0))` is always multiplied (a -0 price stays -0).
// The company amounts are `x / rate if rate else 0.0` (a 0 or -0 rate gives +0.0), not rounded for
// `round_globally`; `company.currency_id.round` is `floatRound({ precisionRounding })`.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { getTaxDetails } from './get-tax-details';
import { defaultHooks, type TaxComputationHooks } from './hooks';

import type {
  BaseLineInput,
  CompanyInput,
  CurrencyInput,
  WorkTaxData,
  WorkTaxDetails,
} from './document-types';

export const roundWith = (currency: CurrencyInput, value: number): number =>
  floatRound(value, { precisionRounding: currency.rounding });

export function addTaxDetailsInBaseLine(
  baseLine: BaseLineInput,
  company: CompanyInput,
  hooks: TaxComputationHooks = defaultHooks,
): WorkTaxDetails {
  const roundingMethod = company.taxCalculationRoundingMethod;
  const priceUnitAfterDiscount = baseLine.priceUnit * (1 - (baseLine.discount ?? 0.0) / 100.0);
  // Only leaves reach `filter_tax_function`: a group is replaced by its children before the filter.
  const excludedTaxIds = baseLine.taxes
    .flatMap((tax) => (tax.amountType === 'group' ? tax.children : [tax]))
    .filter((tax) => !hooks.filterTax(tax, baseLine))
    .map((tax) => tax.id);
  const computation = getTaxDetails({
    priceUnit: priceUnitAfterDiscount,
    quantity: baseLine.quantity,
    taxes: baseLine.taxes,
    precisionRounding: baseLine.currency.rounding,
    roundingMethod,
    excludedTaxIds,
    specialMode: baseLine.specialMode,
    documentTaxMode: baseLine.documentTaxMode,
  });

  const { rate } = baseLine;
  const toCompany = (amount: number): number => (rate !== 0 ? amount / rate : 0.0);
  const roundPerLine = roundingMethod === 'round_per_line';
  const companyAmount = (amount: number): number =>
    roundPerLine ? roundWith(company.currency, toCompany(amount)) : toCompany(amount);

  const taxesData: WorkTaxData[] = computation.taxesData.map((taxData) => ({
    tax: taxData.tax,
    taxes: taxData.taxes,
    groupTaxId: taxData.groupTaxId,
    batch: taxData.batch,
    priceInclude: taxData.priceInclude,
    originalPriceInclude: taxData.originalPriceInclude,
    isReverseCharge: taxData.isReverseCharge,
    rawTaxAmountCurrency: taxData.taxAmount,
    rawTaxAmount: companyAmount(taxData.taxAmount),
    rawBaseAmountCurrency: taxData.baseAmount,
    rawBaseAmount: companyAmount(taxData.baseAmount),
    // Replaced by `roundBaseLinesTaxDetails`, which rounds the raw amounts.
    taxAmountCurrency: taxData.taxAmount,
    taxAmount: taxData.taxAmount,
    baseAmountCurrency: taxData.baseAmount,
    baseAmount: taxData.baseAmount,
  }));

  return {
    rawTotalExcludedCurrency: computation.totalExcluded,
    rawTotalExcluded: companyAmount(computation.totalExcluded),
    rawTotalIncludedCurrency: computation.totalIncluded,
    rawTotalIncluded: companyAmount(computation.totalIncluded),
    totalExcludedCurrency: 0.0,
    totalExcluded: 0.0,
    totalIncludedCurrency: 0.0,
    totalIncluded: 0.0,
    deltaTotalExcludedCurrency: 0.0,
    deltaTotalExcluded: 0.0,
    taxesData,
  };
}

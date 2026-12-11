// Pure ports of the hr.expense amount computes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned 67611077d3ee)
//   _compute_total_amount_currency :567-574
//   _compute_total_amount          :587-653
//   _compute_tax_amount_currency   :743-766
//   _compute_tax_amount            :768-796
//   _compute_price_unit            :798-824
//   _needs_product_price_computation :1881-1884 (inlined by the caller)
// The tax math is pkg-tax's computeBaseLinesTaxDetails; the currency rounding
// is pkg-currency's. Recordsets and ORM writes stay in the caller: a null
// result means "no assignment", Odoo's `continue`.

import { priceCompute } from '@odoo/addon-product';
import { roundCurrency } from '@odoo/pkg-currency';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { CompanyInput, CurrencyInput, GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

import { computeExpenseTaxDetails } from './taxes';

export interface TotalAmountCurrencyValues {
  /** The record is in `self.filtered('product_has_cost')`. */
  readonly productHasCost: boolean;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
  readonly rate: number;
}

/**
 * _compute_total_amount_currency (:567-574): the price-included total of the
 * base line, only for expenses whose product has a cost (the recordset filter
 * is an input). Null means the field is left untouched.
 */
export function computeTotalAmountCurrency(values: TotalAmountCurrencyValues): number | null {
  if (!values.productHasCost) return null;
  return computeExpenseTaxDetails(values).taxDetails.totalIncludedCurrency;
}

export interface TotalAmountUnchanged {
  readonly currency: boolean;
  readonly totalAmountCurrency: boolean;
  readonly date: boolean;
  readonly company: boolean;
}

export interface TotalAmountValues {
  readonly companyId: bigint | null;
  readonly isMultipleCurrency: boolean;
  readonly totalAmountCurrency: number;
  /** _get_default_currency_rate(date_today) for the foreign currency. */
  readonly defaultRate: number;
  /** `_origin` comparisons: true when the value did not change. */
  readonly unchanged: TotalAmountUnchanged;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** `expense.currency_id`, the base line currency (see the quirk below). */
  readonly currency: CurrencyInput;
  /** The company currency and its tax rounding method. */
  readonly company: CompanyInput;
  readonly rate: number;
}

/**
 * _compute_total_amount (:587-653): without a company nothing is assigned
 * (null). In a foreign currency the company total is the tax-included total of
 * the currency total converted at the default rate, unless currency, currency
 * total, date and company are unchanged; in the company currency it is the
 * currency total.
 *
 * Faithful quirk: the multi-currency branch of the source passes
 * `currency=company_currency_id` to _prepare_base_line_for_taxes_computation,
 * but the loader only reads `currency_id`, so the base line keeps the expense
 * currency while reading `total_included_currency` into `total_amount`.
 */
export function computeTotalAmount(values: TotalAmountValues): number | null {
  if (values.companyId === null) return null;
  if (!values.isMultipleCurrency) return values.totalAmountCurrency;
  const { unchanged } = values;
  if (unchanged.currency && unchanged.totalAmountCurrency && unchanged.date && unchanged.company) {
    return null;
  }
  const line = computeExpenseTaxDetails({
    priceUnit: values.totalAmountCurrency * values.defaultRate,
    quantity: 1.0,
    taxes: values.taxes,
    currency: values.company.currency,
    company: values.company,
    rate: 1.0,
  });
  return line.taxDetails.totalIncludedCurrency;
}

export interface TaxAmountCurrencyValues {
  readonly companyId: bigint | null;
  readonly totalAmountCurrency: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
  readonly rate: number;
}

export interface TaxAmountCurrencyResult {
  readonly taxAmountCurrency: number;
  readonly untaxedAmountCurrency: number;
}

/**
 * _compute_tax_amount_currency (:743-766): the tax and untaxed parts of the
 * currency total, from the base line with the total as its unit price. Null
 * without a company (no assignment).
 */
export function computeTaxAmountCurrency(
  values: TaxAmountCurrencyValues,
): TaxAmountCurrencyResult | null {
  if (values.companyId === null) return null;
  const { taxDetails } = computeExpenseTaxDetails({
    priceUnit: values.totalAmountCurrency,
    quantity: 1.0,
    taxes: values.taxes,
    currency: values.currency,
    company: values.company,
    rate: values.rate,
  });
  return {
    taxAmountCurrency: taxDetails.totalIncludedCurrency - taxDetails.totalExcludedCurrency,
    untaxedAmountCurrency: taxDetails.totalExcludedCurrency,
  };
}

export interface TaxAmountValues {
  readonly companyId: bigint | null;
  readonly isMultipleCurrency: boolean;
  readonly totalAmount: number;
  readonly taxAmountCurrency: number;
  readonly untaxedAmountCurrency: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
  readonly rate: number;
}

export interface TaxAmountResult {
  readonly taxAmount: number;
  readonly untaxedAmount: number;
}

/**
 * _compute_tax_amount (:768-796): in the company currency the currency values
 * are copied; in a foreign currency they are recomputed from the company total
 * (same `currency` kwarg quirk as _compute_total_amount). Null without a
 * company (no assignment).
 */
export function computeTaxAmount(values: TaxAmountValues): TaxAmountResult | null {
  if (values.companyId === null) return null;
  if (!values.isMultipleCurrency) {
    return { taxAmount: values.taxAmountCurrency, untaxedAmount: values.untaxedAmountCurrency };
  }
  const { taxDetails } = computeExpenseTaxDetails({
    priceUnit: values.totalAmount,
    quantity: 1.0,
    taxes: values.taxes,
    currency: values.currency,
    company: values.company,
    rate: values.rate,
  });
  return {
    taxAmount: taxDetails.totalIncludedCurrency - taxDetails.totalExcludedCurrency,
    untaxedAmount: taxDetails.totalExcludedCurrency,
  };
}

export interface PriceUnitValues {
  readonly state: string | null;
  readonly companyId: bigint | null;
  /** _needs_product_price_computation() (:1881-1884): `product_has_cost`. */
  readonly needsProductPriceComputation: boolean;
  readonly standardPrice: number;
  /** `product_id.uom_id`. */
  readonly productUom: UnitOfMeasure;
  /** `expense.product_uom_id`; null for Odoo's False (no UoM conversion). */
  readonly expenseUom: UnitOfMeasure | null;
  readonly totalAmount: number;
  readonly quantity: number;
  readonly companyCurrencyRounding: number;
}

/**
 * _compute_price_unit (:798-824): only a draft expense with a company. A
 * product with a cost uses product._price_compute('standard_price') in the
 * expense UoM (addon-product's priceCompute); otherwise the company-currency
 * unit price is the total over the quantity (or the total at quantity 0).
 * Null means no assignment.
 */
export function computePriceUnit(values: PriceUnitValues): number | null {
  if (values.state !== 'draft') return null;
  if (values.companyId === null) return null;
  if (values.needsProductPriceComputation) {
    return priceCompute({
      priceType: 'standard_price',
      price: values.standardPrice,
      uom: values.expenseUom ? { from: values.productUom, to: values.expenseUom } : null,
    });
  }
  return roundCurrency(values.totalAmount / (values.quantity || 1), values.companyCurrencyRounding);
}

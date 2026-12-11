// Pure ports of the hr.expense product computes.
// Source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _compute_from_product          :509-513
//   _compute_uom_id                :515-518
//   _compute_tax_ids               :720-726
//   _compute_account_id            :858-874
//   _compute_analytic_distribution :932-942
// Products, accounts, taxes and distribution models are plain values here;
// the ORM reads (and the company context) stay in the caller.

import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

/** A tax the product supplies, with the company it belongs to (null = shared). */
export interface ProductTaxRef {
  readonly id: number;
  readonly companyId: bigint | null;
}

export interface FromProductValues {
  readonly productId: bigint | null;
  readonly standardPrice: number;
  readonly companyCurrencyRounding: number;
  /** `product_id.supplier_taxes_id`, in recordset order. */
  readonly supplierTaxes: readonly ProductTaxRef[];
  readonly companyId: bigint | null;
}

export interface FromProductResult {
  readonly productHasCost: boolean;
  readonly productHasTax: boolean;
}

/**
 * _compute_from_product (:509-513): a product has a cost when its standard
 * price is not zero in the company currency, and a tax when one of its
 * supplier taxes belongs to the company (or to no company).
 */
export function computeFromProduct(values: FromProductValues): FromProductResult {
  const productHasCost =
    values.productId !== null &&
    !isCurrencyZero(values.standardPrice, values.companyCurrencyRounding);
  const productHasTax = values.supplierTaxes.some(
    (tax) => tax.companyId === null || tax.companyId === values.companyId,
  );
  return { productHasCost, productHasTax };
}

/** _compute_uom_id (:515-518): the product's unit of measure. */
export function computeUomId(productUomId: bigint | null): bigint | null {
  return productUomId;
}

export interface TaxIdsValues {
  readonly companyId: bigint | null;
  readonly supplierTaxes: readonly ProductTaxRef[];
}

/**
 * _compute_tax_ids (:720-726): the product supplier taxes of the expense
 * company. Without a company the source skips the record (null here: leave
 * the field untouched).
 */
export function computeTaxIds(values: TaxIdsValues): number[] | null {
  if (values.companyId === null) return null;
  return values.supplierTaxes
    .filter((tax) => tax.companyId === null || tax.companyId === values.companyId)
    .map((tax) => tax.id);
}

export interface AccountIdValues {
  readonly existingBillId: bigint | null;
  /** The first payable line's account of the existing bill. */
  readonly existingBillPayableAccountId: bigint | null;
  readonly hasExistingBill: boolean;
  /** `vendor_id.commercial_partner_id.property_account_payable_id`. */
  readonly vendorPayableAccountId: bigint | null;
  readonly companyPayableAccountId: bigint | null;
  readonly productId: bigint | null;
  /** `product_tmpl_id._get_product_accounts()['expense']`. */
  readonly productExpenseAccountId: bigint | null;
  readonly companyExpenseAccountId: bigint | null;
}

/**
 * _compute_account_id (:858-874): the existing bill's payable account, else
 * the vendor's payable (or the company's) for an existing bill, else the
 * product's expense account, else the company expense account.
 */
export function computeAccountId(values: AccountIdValues): bigint | null {
  let account: bigint | null = null;
  if (values.existingBillId !== null) {
    account = values.existingBillPayableAccountId;
  } else if (values.hasExistingBill) {
    account = values.vendorPayableAccountId ?? values.companyPayableAccountId;
  } else if (values.productId !== null) {
    account = values.productExpenseAccountId;
  }
  return account ?? values.companyExpenseAccountId;
}

export interface AnalyticDistributionValues {
  /** `account.analytic.distribution.model._get_distribution(...)`, resolved by the caller. */
  readonly distribution: Readonly<Record<string, number>> | null;
  /** The current `analytic_distribution` (Odoo's False is null). */
  readonly currentDistribution: Readonly<Record<string, number>> | null;
}

/**
 * _compute_analytic_distribution (:932-942): the model distribution when it
 * is non-empty, else the current distribution (Odoo's `a or b`; an empty
 * dict is falsy).
 */
export function computeAnalyticDistribution(
  values: AnalyticDistributionValues,
): Readonly<Record<string, number>> | null {
  if (values.distribution && Object.keys(values.distribution).length > 0) {
    return values.distribution;
  }
  return values.currentDistribution;
}

export interface StandardPriceUpdateWarningValues {
  readonly newStandardPrice: number;
  readonly companyCurrencyRounding: number;
  /** The `price_unit` of each read group row over draft expenses of the product. */
  readonly undoneExpensePriceUnits: readonly number[];
}

/**
 * product.product.get_standard_price_update_warning (product_product.py:14-31):
 * a warning is needed when draft expenses use the product and their rounded
 * price units are not exactly the new rounded standard price. Odoo returns the
 * translated message or False; the port returns the boolean.
 */
export function getStandardPriceUpdateWarning(values: StandardPriceUpdateWarningValues): boolean {
  if (values.undoneExpensePriceUnits.length === 0) return false;
  const priceUnits = values.undoneExpensePriceUnits.map((price) =>
    roundCurrency(price, values.companyCurrencyRounding),
  );
  const roundedPrice = roundCurrency(values.newStandardPrice, values.companyCurrencyRounding);
  return priceUnits.length > 1 || (priceUnits.length === 1 && !priceUnits.includes(roundedPrice));
}

export interface StandardPriceExpenseValues {
  readonly standardPrice: number;
  readonly companyCurrencyRounding: number;
  readonly totalAmount: number;
}

export interface StandardPriceExpenseResult {
  readonly productHasCost: boolean;
  readonly priceUnit: number;
  /** Present only without a cost: the quantity is reset to 1. */
  readonly quantity?: number;
}

/**
 * product.product.write's expense update (product_product.py:33-60): a draft
 * expense of the product takes the new standard price as unit price when the
 * product has a cost, else quantity 1 and its current total as unit price.
 */
export function computeExpenseValsFromStandardPrice(
  values: StandardPriceExpenseValues,
): StandardPriceExpenseResult {
  const productHasCost = !isCurrencyZero(values.standardPrice, values.companyCurrencyRounding);
  if (productHasCost) return { productHasCost, priceUnit: values.standardPrice };
  return { productHasCost, quantity: 1, priceUnit: values.totalAmount };
}

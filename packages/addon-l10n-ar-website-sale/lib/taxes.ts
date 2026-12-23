// Pure port of the tax helpers l10n_ar_website_sale reaches through
// website_sale's `_apply_taxes_to_price`.
//
// Source: odoo-old/addons/l10n_ar_website_sale/models/product_template.py
// (Odoo 20 @ 67611077d3ee) and the methods it calls:
//   website_sale/models/product_template.py:1228-1264  _apply_taxes_to_price
//   account/models/account_tax.py:1344-1392            _adapt_price_unit_to_another_taxes
//   account/models/account_tax.py:905-925              _is_price_included
//   account/models/account_tax.py:313-319              _compute_price_include
//   account/models/account_tax.py:476-479              _compute_has_negative_factor
// Recordsets, the request and the ORM stay in the caller: these functions
// decide one price from the tax values pkg-tax describes.

import { computeAll, isPriceIncluded as isTaxPriceIncluded } from '@odoo/pkg-tax';
import { pythonSum } from '@odoo/pkg-tax/python-sum';

import type {
  ComputeAllInput,
  GroupTaxInput,
  RoundingMethodInput,
  SpecialMode,
  TaxInput,
  TaxMode,
} from '@odoo/pkg-tax';

/** A tax or a group of taxes, as pkg-tax describes them. */
export type TaxLike = TaxInput | GroupTaxInput;
/** `_apply_taxes_to_price`'s `tax_display` argument. */
export type TaxDisplay = 'total_excluded' | 'total_included';
/** `website.tax_display`. */
export type WebsiteTaxDisplay = 'tax_excluded' | 'tax_included';

export interface IsPriceIncludedOptions {
  readonly documentTaxMode?: TaxMode | null;
  readonly specialMode?: SpecialMode;
  /** `company_id.account_price_include` for a group tax, which carries no field. */
  readonly companyPriceInclude?: TaxMode;
}

/**
 * `_is_price_included` (account_tax.py:905-925), reading the `price_include`
 * value of `_compute_price_include` (:313-319) and `has_negative_factor`
 * (:476-479). A leaf tax delegates to pkg-tax's port of the same method; a
 * group tax carries no price fields in pkg-tax's shape, so the company
 * setting is a caller input.
 */
export function isPriceIncluded(tax: TaxLike, options: IsPriceIncludedOptions = {}): boolean {
  if (tax.amountType !== 'group') {
    return isTaxPriceIncluded(tax, options.documentTaxMode, options.specialMode);
  }
  const specialMode = options.specialMode ?? false;
  if (specialMode === 'total_included') return true;
  if (specialMode === 'total_excluded') return false;
  if (options.documentTaxMode) return options.documentTaxMode === 'tax_included';
  return options.companyPriceInclude === 'tax_included';
}

/**
 * Odoo recordset equality (odoo/orm/models.py:6123-6126): the same model and
 * the same set of ids, reordering ignored.
 */
function sameTaxSet(first: readonly TaxLike[], second: readonly TaxLike[]): boolean {
  const ids = new Set(first.map((tax) => tax.id));
  const otherIds = new Set(second.map((tax) => tax.id));
  if (ids.size !== otherIds.size) return false;
  for (const id of ids) {
    if (!otherIds.has(id)) return false;
  }
  return true;
}

export interface AdaptPriceUnitInput {
  readonly priceUnit: number;
  readonly originalTaxes: readonly TaxLike[];
  readonly newTaxes: readonly TaxLike[];
  /** `res.currency.rounding`. */
  readonly currencyRounding: number;
  readonly documentTaxMode?: TaxMode | null;
  readonly product?: ComputeAllInput['product'];
  readonly productUom?: ComputeAllInput['productUom'];
}

/**
 * `_adapt_price_unit_to_another_taxes` (account_tax.py:1344-1392): the price
 * unit expressed with `originalTaxes`, rewritten for `newTaxes`. Only adapted
 * when every original tax is price-included; otherwise the price unit is
 * returned unchanged.
 */
export function adaptPriceUnitToAnotherTaxes(input: AdaptPriceUnitInput): number {
  const { priceUnit, originalTaxes, newTaxes, currencyRounding, documentTaxMode } = input;
  if (
    sameTaxSet(originalTaxes, newTaxes) ||
    originalTaxes.some((tax) => !isPriceIncluded(tax, { documentTaxMode }))
  ) {
    return priceUnit;
  }

  // Find the price unit without tax (:1375-1383).
  const original = computeAll({
    priceUnit,
    quantity: 1,
    taxes: originalTaxes,
    precisionRounding: currencyRounding,
    roundingMethod: 'round_globally',
    documentTaxMode,
    product: input.product,
    productUom: input.productUom,
  });

  // Find the new price unit after applying the price included taxes
  // (:1385-1391). Odoo's second call omits document_tax_mode.
  const mapped = computeAll({
    priceUnit: original.totalExcluded,
    quantity: 1,
    taxes: newTaxes,
    precisionRounding: currencyRounding,
    roundingMethod: 'round_globally',
    specialMode: 'total_excluded',
    product: input.product,
    productUom: input.productUom,
  });
  const delta = pythonSum(
    mapped.taxesData.filter((line) => line.priceInclude).map((line) => line.taxAmount),
  );
  return original.totalExcluded + delta;
}

export interface ApplyTaxesToPriceInput {
  readonly price: number;
  /** `res.currency.rounding`. */
  readonly currencyRounding: number;
  /** `product.template.taxes_id` (or the variant's), already company-filtered. */
  readonly productTaxes: readonly TaxLike[];
  /** `fiscal_position.map_tax(productTaxes)`; pkg-tax's `mapTax` is the pure mapping. */
  readonly taxes: readonly TaxLike[];
  readonly taxDisplay?: TaxDisplay | null;
  readonly websiteTaxDisplay?: WebsiteTaxDisplay | null;
  /** `company.tax_calculation_rounding_method`. */
  readonly roundingMethod: RoundingMethodInput;
  readonly product?: ComputeAllInput['product'];
  readonly productUom?: ComputeAllInput['productUom'];
}

/**
 * `tax_display` resolution of `_apply_taxes_to_price` (:1260-1263): an
 * explicit display wins, otherwise the website's tax display decides.
 */
export function resolveTaxDisplay(
  taxDisplay?: TaxDisplay | null,
  websiteTaxDisplay?: WebsiteTaxDisplay | null,
): TaxDisplay {
  if (taxDisplay) return taxDisplay;
  return websiteTaxDisplay === 'tax_excluded' ? 'total_excluded' : 'total_included';
}

/**
 * `_apply_taxes_to_price` (website_sale/models/product_template.py:1228-1264):
 * with no product taxes the raw price is returned untouched (:1235-1237);
 * otherwise the price unit is adapted to the mapped taxes, taxes are computed
 * for one unit and the requested total is returned. The partner and the
 * language Odoo passes to `compute_all` are not modelled, nor is the request's
 * fiscal position: the caller supplies the mapped taxes.
 */
export function applyTaxesToPrice(input: ApplyTaxesToPriceInput): number {
  if (input.productTaxes.length === 0) return input.price;

  const price = adaptPriceUnitToAnotherTaxes({
    priceUnit: input.price,
    originalTaxes: input.productTaxes,
    newTaxes: input.taxes,
    currencyRounding: input.currencyRounding,
    product: input.product,
    productUom: input.productUom,
  });

  const taxDetails = computeAll({
    priceUnit: price,
    quantity: 1,
    taxes: input.taxes,
    precisionRounding: input.currencyRounding,
    roundingMethod: input.roundingMethod,
    product: input.product,
    productUom: input.productUom,
  });

  return resolveTaxDisplay(input.taxDisplay, input.websiteTaxDisplay) === 'total_excluded'
    ? taxDetails.totalExcluded
    : taxDetails.totalIncluded;
}

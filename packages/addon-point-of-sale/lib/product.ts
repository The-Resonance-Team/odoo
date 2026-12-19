// Pure ports of the point_of_sale product extensions of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/product_template.py
//   _compute_color              :70-74
//   _process_pos_ui_product_product :190-222 (the tax filter)
//   _onchange_sale_ok           :274-277
//   _onchange_available_in_pos  :279-282
//   _check_combo_inclusions     :284-289

import type { CheckResult, OpaqueId } from './common';

/**
 * _compute_color: the first POS category's color. Odoo only assigns when there
 * is a category, so the previous value is kept otherwise: undefined here.
 */
export function computeColorFromCategories(categoryColors: readonly number[]): number | undefined {
  return categoryColors.length > 0 ? categoryColors[0] : undefined;
}

/** _onchange_sale_ok: a product that cannot be sold is not available in POS. */
export function computeAvailableInPosOnSaleOk(input: {
  readonly saleOk: boolean;
  readonly availableInPos: boolean;
}): boolean {
  return input.saleOk ? input.availableInPos : false;
}

/** _onchange_available_in_pos: a product available in POS must be sellable. */
export function computeSaleOkOnAvailableInPos(input: {
  readonly availableInPos: boolean;
  readonly saleOk: boolean;
}): boolean {
  return input.availableInPos && !input.saleOk ? true : input.saleOk;
}

/** _check_combo_inclusions: an unavailable product cannot stay in a combo. */
export function checkComboInclusions(input: {
  readonly availableInPos: boolean;
  readonly comboName: string | null;
}): CheckResult<'in-combo'> {
  if (!input.availableInPos && input.comboName) return { ok: false, reason: 'in-combo' };
  return { ok: true };
}

export interface TaxFilterInput {
  readonly productTaxIds: readonly number[];
  /** `company id -> tax ids` of the taxes of the current company. */
  readonly taxIdsByCompanyId: ReadonlyMap<number, readonly number[]>;
  /** The current company and its parents, closest first. */
  readonly companyChain: readonly number[];
}

/**
 * _process_pos_ui_product_product's filter_taxes_on_company: the first company
 * in the chain that has a tax of the product wins. Odoo builds a Python set
 * (arbitrary order); the port returns the intersection sorted ascending.
 */
export function filterTaxesOnCompany(input: TaxFilterInput): number[] {
  for (const companyId of input.companyChain) {
    const companyTaxIds = input.taxIdsByCompanyId.get(companyId) ?? [];
    const intersection = input.productTaxIds
      .filter((taxId) => companyTaxIds.includes(taxId))
      .sort((left, right) => left - right);
    if (intersection.length > 0) return intersection;
  }
  return [];
}

/** The `_is_pos_special_product` flag of a loaded product. */
export function isPosSpecialProduct(
  productId: OpaqueId,
  specialProductIds: readonly OpaqueId[],
): boolean {
  return specialProductIds.includes(productId);
}

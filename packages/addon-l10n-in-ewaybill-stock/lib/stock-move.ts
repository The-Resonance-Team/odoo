// Pure port of the stock.move e-waybill compute decisions.
// Source: odoo-old/addons/l10n_in_ewaybill_stock/models/stock_move.py:31-53
// (Odoo 20 @ 67611077d3ee).

export interface EwaybillComputeContext {
  /** The first linked e-waybill's `state`; null when none is linked */
  readonly ewaybillState: string | null;
  /** `picking_id.country_code` */
  readonly countryCode: string | null;
}

/** The shared guard of both computes (stock_move.py:35,42): pending e-waybill in India. */
export function shouldComputeEwaybillValues(context: EwaybillComputeContext): boolean {
  return context.ewaybillState === 'pending' && context.countryCode === 'IN';
}

/**
 * `_compute_l10n_in_ewaybill_price_unit` (stock_move.py:31-36): when the guard
 * holds, store `_l10n_in_get_product_price_unit()`; otherwise the field keeps
 * its value (null here means no write).
 */
export function computeEwaybillPriceUnit(
  context: EwaybillComputeContext & { readonly productPriceUnit: number },
): number | null {
  return shouldComputeEwaybillValues(context) ? context.productPriceUnit : null;
}

export interface EwaybillTaxRef {
  readonly id: number;
  /** `company_id`; null is Odoo's False (a tax shared by all companies) */
  readonly companyId: number | null;
}

export interface EwaybillTaxIdsInput extends EwaybillComputeContext {
  /** `_l10n_in_get_product_tax()['is_from_order']` */
  readonly isFromOrder: boolean;
  /** `_l10n_in_get_product_tax()['taxes']` */
  readonly taxes: readonly EwaybillTaxRef[];
  /** `fiscal_position_id.map_tax()`; null when no fiscal position is set */
  readonly mapTaxes: ((taxes: readonly EwaybillTaxRef[]) => readonly EwaybillTaxRef[]) | null;
  /** `company_id.id` for the `_check_company_domain` filter */
  readonly companyId: number;
}

/**
 * `_compute_l10n_in_tax_ids` (stock_move.py:38-53): taxes coming from a
 * sale/purchase order are kept as-is; otherwise the fiscal position maps them
 * and the result keeps taxes of this company or of no company.
 */
export function computeEwaybillTaxIds(input: EwaybillTaxIdsInput): number[] | null {
  if (!shouldComputeEwaybillValues(input)) return null;
  if (input.isFromOrder) return input.taxes.map((tax) => tax.id);
  const taxes = input.mapTaxes ? input.mapTaxes(input.taxes) : input.taxes;
  return taxes
    .filter((tax) => tax.companyId === null || tax.companyId === input.companyId)
    .map((tax) => tax.id);
}

// purchase.order.line procurement extensions (odoo-old/addons/sale_purchase_stock/
// models/purchase_order.py):
//   _find_candidate                              :35-43
//   _prepare_purchase_order_line_from_procurement :45-54
//   _vendor_lang_procurement_values              :56-71
//
// The order line search, the inherited candidate selection
// (@odoo/addon-purchase-stock selectCandidateLine) and the create stay in the
// caller; these functions decide the values.

export interface ProcurementValues {
  /** move_dest_ids; an empty list is falsy in Python. */
  readonly moveDestIds?: readonly bigint[] | null;
  readonly saleLineId?: bigint | null;
  /** analytic_distribution; an empty dict is falsy in Python. */
  readonly analyticDistribution?: Readonly<Record<string, number>> | null;
  readonly productDescriptionVariants?: string | null;
}

/** Python truthiness of `values.get('move_dest_ids')`: a non-empty list. */
function hasMoveDests(values: ProcurementValues): boolean {
  return (
    values.moveDestIds !== null && values.moveDestIds !== undefined && values.moveDestIds.length > 0
  );
}

/** Python truthiness of `values.get('analytic_distribution')`: a non-empty dict. */
function hasAnalyticDistribution(values: ProcurementValues): boolean {
  const distribution = values.analyticDistribution;
  return (
    distribution !== null && distribution !== undefined && Object.keys(distribution).length > 0
  );
}

export interface SaleLineCandidate {
  readonly saleLineId: bigint | null;
}

/**
 * _find_candidate: the vendor-language values are prepared first (see
 * vendorLangProcurementValues). A dropshipping procurement - no destination
 * moves and a sale line - only considers purchase lines of the same sale
 * line; any other procurement considers every line. The filtered lines then go
 * to the inherited candidate selection.
 */
export function filterCandidateLinesBySaleLine<T extends SaleLineCandidate>(
  lines: readonly T[],
  values: ProcurementValues,
): readonly T[] {
  const saleLineId = values.saleLineId ?? null;
  if (hasMoveDests(values) || saleLineId === null) return lines;
  return lines.filter((line) => line.saleLineId === saleLineId);
}

export interface PurchaseLineValues {
  /** Odoo False when unset; null here. */
  readonly saleLineId?: bigint | null;
  readonly analyticDistribution?: Readonly<Record<string, number>>;
}

/**
 * _prepare_purchase_order_line_from_procurement: after the inherited values, a
 * procurement without destination moves copies its sale line (set or empty),
 * and a set analytic distribution is copied. An empty distribution is ignored,
 * as in Python.
 */
export function applyProcurementValuesToPurchaseLine<T extends Record<string, unknown>>(
  lineValues: T,
  values: ProcurementValues,
): T & PurchaseLineValues {
  let result: T & PurchaseLineValues = lineValues;
  if (!hasMoveDests(values)) {
    result = { ...result, saleLineId: values.saleLineId ?? null };
  }
  if (hasAnalyticDistribution(values)) {
    result = {
      ...result,
      analyticDistribution: values.analyticDistribution as Readonly<Record<string, number>>,
    };
  }
  return result;
}

export interface VendorLangInput {
  /** values.sale_line_id exists in the database (browse(...).exists()). */
  readonly saleLineExists: boolean;
  /** vendor.lang, null when unset. */
  readonly vendorLang: string | null;
  /** sale_line.with_context(lang=...)._get_sale_order_line_multiline_description_variants(). */
  readonly renderVariants: (lang: string) => string;
}

/**
 * _vendor_lang_procurement_values: the variant description is re-rendered in
 * the vendor language (and stripped) when a sale line exists, a variant
 * description is set and the vendor has a language. The same object is
 * returned, unchanged, otherwise.
 */
export function vendorLangProcurementValues<T extends ProcurementValues>(
  values: T,
  input: VendorLangInput,
): T {
  if (!input.saleLineExists || !values.productDescriptionVariants || !input.vendorLang) {
    return values;
  }
  return {
    ...values,
    productDescriptionVariants: input.renderVariants(input.vendorLang).trim(),
  };
}

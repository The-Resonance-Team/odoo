// Pure ports of the stock_delivery product label layout.
// Source: odoo-old/addons/stock_delivery/wizard/product_label_layout.py
// (pinned 67611077d3ee), lines cited per function.

/**
 * `_prepare_label_values` (:7-13): the label values gain the product HS code,
 * empty when unset.
 */
export function addHsCodeToLabelValues(
  labelValues: Readonly<Record<string, unknown>>,
  hsCode: string | null,
): Record<string, unknown> {
  return { ...labelValues, hs_code: hsCode || '' };
}

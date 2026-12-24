// Pure port of purchase_alternative_stock.purchase.order._compute_on_time_rate_perc.
//
// Source: odoo-old/addons/purchase_alternative_stock/models/purchase.py
// (Odoo 20 @ 67611077d3ee). `on_time_rate` is a percentage 0..100 computed by
// purchase_stock; this addon exposes it as a 0..1 ratio for the percentage
// widget, or -1 when the rate is unknown.

/**
 * _compute_on_time_rate_perc (:12-18): ratio for the percentage widget, or -1
 * when the vendor has no on-time rate.
 */
export function computeOnTimeRatePerc(onTimeRate: number): number {
  if (onTimeRate >= 0) {
    return onTimeRate / 100;
  }
  return -1;
}

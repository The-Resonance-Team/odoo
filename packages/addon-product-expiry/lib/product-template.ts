// Pure ports of the product_expiry extensions of product.product and
// product.template.
// Source: odoo-old/addons/product_expiry/models/product_product.py (pinned
// 67611077d3ee):
//   _compute_quantities_dict :11-12
//   ProductTemplate.write   :56-59

import { isOdooTruthy } from './common';

/**
 * `ProductTemplate.write` (:56-59): clearing the tracking also disables the
 * expiration dates. Returns the write values, a new object.
 */
export function planTemplateWrite(
  vals: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  if ('tracking' in vals && !isOdooTruthy(vals.tracking)) {
    return { ...vals, use_expiration_date: false };
  }
  return { ...vals };
}

/**
 * `_compute_quantities_dict` (:11-12): the override only injects
 * `with_expiration=today` into the context of the stock quantity gather. The
 * context values are returned; the gather itself is the caller's.
 */
export function computeWithExpirationContext(today: string): { readonly with_expiration: string } {
  return { with_expiration: today };
}

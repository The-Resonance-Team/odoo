import type { Domain } from './domain';

export const DEFAULT_ABANDONED_COUPON_VALIDITY_DAYS = 4;

/**
 * Days an abandoned e-commerce order keeps its coupons. The configured value
 * falls back to 4 days when unset (and when zero).
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:237-250`
 * (`SaleOrder._gc_abandoned_coupons`).
 */
export function getAbandonedCouponValidityDays(configValue: number | null | undefined): number {
  return configValue || DEFAULT_ABANDONED_COUPON_VALIDITY_DAYS;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * The write-date cutoff as an Odoo datetime string (`YYYY-MM-DD HH:MM:SS`),
 * `validityDays` before `now`. `now` is the naive UTC timestamp Odoo's
 * `fields.Datetime.now()` returns; the arithmetic is exact days.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:237-250`
 * (`SaleOrder._gc_abandoned_coupons`).
 */
export function getAbandonedCouponCutoff(now: Date, validityDays: number): string {
  const cutoff = new Date(now.getTime() - validityDays * 24 * 60 * 60 * 1000);
  return (
    cutoff.getUTCFullYear() +
    '-' +
    pad(cutoff.getUTCMonth() + 1) +
    '-' +
    pad(cutoff.getUTCDate()) +
    ' ' +
    pad(cutoff.getUTCHours()) +
    ':' +
    pad(cutoff.getUTCMinutes()) +
    ':' +
    pad(cutoff.getUTCSeconds())
  );
}

/**
 * Draft website orders untouched since the cutoff that still hold coupons.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:237-250`
 * (`SaleOrder._gc_abandoned_coupons`).
 */
export function getAbandonedCouponDomain(cutoff: string): Domain {
  return [
    ['state', '=', 'draft'],
    ['write_date', '<', cutoff],
    ['website_id', '!=', false],
    ['applied_coupon_ids', '!=', false],
  ];
}

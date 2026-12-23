/**
 * Pure parts of the queued delivery guide cron in
 * l10n_ar_stock/models/stock_picking.py: the search domain, the per-user
 * grouping, the dequeue plans and the batch-size model.
 */

import type { Domain, PickingRef } from './types';

/** Default `batch_size` of `_cron_l10n_ar_send_delivery_guide` (stock_picking.py:229). */
export const DELIVERY_GUIDE_CRON_BATCH_SIZE = 50;

/**
 * The cron search domain (stock_picking.py:231-233): pickings queued on a cron
 * user. `False` is Odoo's empty Many2one value.
 */
export function deliveryGuideCronDomain(): Domain {
  return [['l10n_ar_delivery_guide_cron_user_id', '!=', false]];
}

/**
 * `records.grouped('l10n_ar_delivery_guide_cron_user_id')`
 * (stock_picking.py:209,250,254): keys in first-occurrence order, each group in
 * recordset order. The cron domain guarantees a user, so falsy keys are
 * skipped rather than modelled as Odoo's False recordset.
 */
export function groupPickingsByCronUser(
  pickings: readonly PickingRef[],
): Map<number, PickingRef[]> {
  const grouped = new Map<number, PickingRef[]>();
  for (const picking of pickings) {
    const userId = picking.cronUserId;
    if (!userId) continue;
    const group = grouped.get(userId);
    if (group) group.push(picking);
    else grouped.set(userId, [picking]);
  }
  return grouped;
}

/**
 * `records -= errors['all_errors']` (stock_picking.py:243): remove the failed
 * pickings while keeping the order of the rest.
 */
export function excludePickings<T extends PickingRef>(
  records: readonly T[],
  excluded: readonly PickingRef[],
): T[] {
  return records.filter((record) => !excluded.includes(record));
}

/**
 * The `search(domain, order='id asc', limit=batch_size)` slice
 * (stock_picking.py:234): order by id and keep the first batch. Pickings
 * without an id keep their relative order at the front (id 0).
 */
export function deliveryGuideCronBatch(
  pickings: readonly PickingRef[],
  batchSize: number = DELIVERY_GUIDE_CRON_BATCH_SIZE,
): PickingRef[] {
  return [...pickings].sort((left, right) => (left.id ?? 0) - (right.id ?? 0)).slice(0, batchSize);
}

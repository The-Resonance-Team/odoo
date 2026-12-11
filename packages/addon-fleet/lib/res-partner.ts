// Pure port of the fleet extension of res.partner.
// Source: odoo-old/addons/fleet/models/res_partner.py (pinned 67611077d3ee):
//   _compute_partner_cars_count :14-20
// The ORM search, the action and the views stay in the caller.

export const PARTNER_CARS_COUNT_FIELD = 'partner_cars_count';

/**
 * _compute_partner_cars_count: the assignment-log count per driver, 0 when
 * the partner has no row. The caller supplies the `_read_group` result
 * (`driver_id in self.ids`, grouped by driver_id, `__count`).
 */
export function computePartnerCarsCount(
  partnerId: bigint,
  carsCount: ReadonlyMap<bigint, number>,
): number {
  return carsCount.get(partnerId) ?? 0;
}

// Pure ports of Odoo 20 repair product behavior (addons/repair/models/product.py).
//
// Sources (pinned odoo-old 67611077d3ee):
//   product.template.service_tracking selection_add [('repair', 'Repair Order')]
//   _get_saleable_tracking_types += ['repair']

export const REPAIR_SERVICE_TRACKING = 'repair' as const;

export const REPAIR_SALEABLE_TRACKING_TYPES = ['repair'] as const;

/** _get_saleable_tracking_types (:38-40): repair is a saleable tracking type. */
export function isRepairSaleableTrackingType(type: string): boolean {
  return (REPAIR_SALEABLE_TRACKING_TYPES as readonly string[]).includes(type);
}

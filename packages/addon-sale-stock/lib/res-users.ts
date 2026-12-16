// Pure port of the Odoo 20 sale_stock extension of res.users.
// Source: odoo-old/addons/sale_stock/models/res_users.py (pinned 67611077d3ee).
// The property field storage and the super() chain stay in the caller.

/**
 * _get_default_warehouse_id (res_users.py:11-14): the user's warehouse property
 * wins, otherwise the value resolved by super().
 */
export function getDefaultWarehouseId(
  propertyWarehouseId: bigint | null,
  superDefaultWarehouseId: bigint | null,
): bigint | null {
  return propertyWarehouseId ?? superDefaultWarehouseId;
}

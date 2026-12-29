// Pure ports of Odoo 20 mrp_subcontracting_dropshipping stock.replenish.mixin extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/stock_replenish_mixin.py

export function getAllowedRouteExclusion(dropShippingRouteId: bigint | null): bigint | null {
  return dropShippingRouteId;
}

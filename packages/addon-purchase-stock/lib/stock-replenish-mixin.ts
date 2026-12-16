// Pure port of Odoo 20 purchase_stock stock.replenish.mixin.
// Source: odoo-old/addons/purchase_stock/models/stock_replenish_mixin.py:13-18
// (_compute_show_vendor and _get_show_vendor).

/**
 * _get_show_vendor (stock_replenish_mixin.py:17-18): the vendor field shows
 * when the route contains a buy rule.
 */
export function computeShowVendor(routeRuleActions: readonly string[]): boolean {
  return routeRuleActions.includes('buy');
}

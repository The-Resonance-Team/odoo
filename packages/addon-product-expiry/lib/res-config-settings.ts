// Pure ports of the product_expiry settings and group extensions.
// Source: odoo-old/addons/product_expiry/models/res_config_settings.py and
// res_groups.py (pinned 67611077d3ee), lines cited per function.

/**
 * `_onchange_group_lot_on_delivery_slip` (res_config_settings.py:13-16):
 * without the lot group the expiry-date display is disabled.
 */
export function computeGroupLotOnDeliverySlipOnchange(input: {
  readonly groupLotOnDeliverySlip: boolean;
  readonly groupExpiryDateOnDeliverySlip: boolean;
}): boolean {
  if (!input.groupLotOnDeliverySlip) return false;
  return input.groupExpiryDateOnDeliverySlip;
}

/**
 * `_onchange_group_stock_production_lot` (res_config_settings.py:18-22): the
 * super onchange runs first (its result is an input here), then enabling the
 * production-lot group enables product_expiry.
 */
export function computeGroupStockProductionLotOnchange(input: {
  readonly groupStockProductionLot: boolean;
  readonly moduleProductExpiry: boolean;
}): boolean {
  if (input.groupStockProductionLot) return true;
  return input.moduleProductExpiry;
}

/**
 * `_onchange_module_product_expiry` (res_config_settings.py:24-27): disabling
 * product_expiry disables the expiry-date display.
 */
export function computeModuleProductExpiryOnchange(input: {
  readonly moduleProductExpiry: boolean;
  readonly groupExpiryDateOnDeliverySlip: boolean;
}): boolean {
  if (!input.moduleProductExpiry) return false;
  return input.groupExpiryDateOnDeliverySlip;
}

/** The xmlid appended by `ResGroups._get_light_group_xmlids` (res_groups.py:9-13). */
export const EXPIRY_DATE_ON_DELIVERY_SLIP_GROUP =
  'product_expiry.group_expiry_date_on_delivery_slip';

/**
 * `_get_light_group_xmlids` (res_groups.py:9-13): the super result plus the
 * delivery-slip expiry group, in that order.
 */
export function computeLightGroupXmlids(baseXmlids: readonly string[]): string[] {
  return [...baseXmlids, EXPIRY_DATE_ON_DELIVERY_SLIP_GROUP];
}

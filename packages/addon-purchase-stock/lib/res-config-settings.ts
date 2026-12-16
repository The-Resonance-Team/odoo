// Pure port of Odoo 20 purchase_stock res.config.settings.
// Source: odoo-old/addons/purchase_stock/models/res_config_settings.py:16-21
// (_get_values): the sale module id when installed.
//
// Days to purchase is a stored company field (res_company.py:7-12), out of
// scope; the dropshipping module flag is storage too.

/**
 * get_values (res_config_settings.py:16-21): the installed sale module id, or
 * null when it is not installed.
 */
export function computeIsInstalledSale(saleModuleId: bigint | null): bigint | null {
  return saleModuleId;
}

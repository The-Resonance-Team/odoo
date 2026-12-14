// Pure part of the stock_account settings extension.
// Source: odoo-old/addons/stock_account/models/res_config_settings.py:4-10
// (pinned 67611077d3ee). Both fields are declarative settings: no compute, no
// onchange, no inverse. `module_stock_landed_costs` is the install switch of
// the stock_landed_costs module and `group_lot_on_invoice` implies a group;
// the settings UI and the group assignment are the caller's.

/** The module installed by `module_stock_landed_costs` (:7-8). */
export const STOCK_LANDED_COSTS_MODULE = 'stock_landed_costs';

/** The group implied by `group_lot_on_invoice` (:9-10). */
export const LOT_ON_INVOICE_IMPLIED_GROUP = 'stock_account.group_lot_on_invoice';

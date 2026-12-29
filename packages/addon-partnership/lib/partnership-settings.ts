// Pure port of the `res.config.settings` onchange of the Odoo 20
// `partnership` addon. The menu record, its write and translation stay with
// the caller.
//
// Source: odoo-old/addons/partnership/models/res_config_settings.py:11-15

/** The menu record the onchange renames (:13). */
export const PARTNERSHIP_MENU_XML_ID = 'partnership.crm_menu_partners';

/**
 * `_onchange_partnership_label` (:11-15): the menu is renamed to the label
 * when it exists; a missing menu is a no-op (`raise_if_not_found=False`).
 */
export function partnershipMenuName(label: string, menuExists: boolean): string | null {
  return menuExists ? label : null;
}

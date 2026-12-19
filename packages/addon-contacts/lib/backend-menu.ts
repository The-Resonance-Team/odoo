// Pure port of the res.partner backend root menu extension.
// Source: odoo-old/addons/contacts/models/res_partner.py
// _get_backend_root_menu_ids :9-10. The menu id comes from `env.ref` in Odoo
// and is injected here.

/**
 * _get_backend_root_menu_ids (res_partner.py:9-10): the super() root menu ids
 * followed by the contacts root menu id (`contacts.menu_contacts`). The order
 * and any duplicates of the base ids are preserved.
 */
export function backendRootMenuIds(baseIds: readonly bigint[], contactsMenuId: bigint): bigint[] {
  return [...baseIds, contactsMenuId];
}

// Pure port of the res.users activity group icon override.
// Source: odoo-old/addons/contacts/models/res_users.py
// _get_activity_groups :9-18. The activity search, grouping and access
// filtering stay in mail and the caller.

/**
 * The contacts application icon. `Manifest.for_addon('contacts').icon`
 * (odoo/modules/module.py:225-226) falls back to
 * `<module>/static/description/icon.png` (module.py:431-443) because the
 * contacts manifest declares no icon.
 */
export const CONTACTS_APP_ICON = 'contacts/static/description/icon.png';

/** One entry of the res.users systray activity groups. */
export interface ActivityGroup {
  readonly model: string;
  readonly icon: string;
}

/**
 * _get_activity_groups (res_users.py:9-18): every systray activity group of
 * the `res.partner` model uses the contacts application icon instead of the
 * base one. Groups of other models keep their icon and the order is
 * preserved. Odoo mutates the group dicts in place; this returns a new list
 * with copied matching groups.
 */
export function applyContactsActivityIcon<T extends ActivityGroup>(groups: readonly T[]): T[] {
  return groups.map((group) =>
    group.model === 'res.partner' ? { ...group, icon: CONTACTS_APP_ICON } : group,
  );
}

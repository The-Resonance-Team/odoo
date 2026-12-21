// Pure ports of the website event menu state, entries and page values.
// Source: odoo-old/addons/website_event/models/event_event.py (pinned
// 67611077d3ee)
//   _get_menu_update_fields      :286-294
//   _get_menu_type_field_matching :296-301
//   _split_menus_state_by_field  :303-319
//   _get_menus_update_by_field   :321-343
//   _get_website_menu_entries    :345-365
// and odoo-old/addons/website_event/models/website_menu.py
//   unlink                       :12-43
//   save                         :45-120
// and odoo-old/addons/website_event/models/website_event_menu.py
//   copy                         :25-58
// The ORM searches, creates, writes and unlinks stay in the caller.

export const MENU_UPDATE_FIELDS = ['community_menu', 'introduction_menu', 'register_menu'] as const;

export type MenuUpdateField = (typeof MENU_UPDATE_FIELDS)[number];

/** `_get_menu_type_field_matching` (:296-301), in Odoo's insertion order. */
export const MENU_TYPE_FIELD_MATCHING: Readonly<Record<string, MenuUpdateField>> = {
  community: 'community_menu',
  introduction: 'introduction_menu',
  register: 'register_menu',
};

export interface MenuStateEvent {
  readonly id: bigint;
  readonly values: Readonly<Record<string, boolean>>;
}

export interface MenuStateSplit {
  readonly activated: readonly bigint[];
  readonly deactivated: readonly bigint[];
}

export type MenusStateByField = Readonly<Record<string, MenuStateSplit>>;

/**
 * `_split_menus_state_by_field` (:303-319): per menu field, the events with
 * it activated and deactivated. Odoo works on recordsets ordered by id.
 */
export function splitMenusStateByField(
  events: readonly MenuStateEvent[],
  fields: readonly string[] = MENU_UPDATE_FIELDS,
): MenusStateByField {
  const sorted = [...events].sort((left, right) => Number(left.id - right.id));
  const result: Record<string, MenuStateSplit> = {};
  for (const field of fields) {
    const activated = sorted.filter((event) => event.values[field]).map((event) => event.id);
    const deactivated = sorted.filter((event) => !event.values[field]).map((event) => event.id);
    result[field] = { activated, deactivated };
  }
  return result;
}

export interface MenusUpdateInput {
  readonly eventIds: readonly bigint[];
  readonly split: MenusStateByField;
  /** The values after the write, by event id. */
  readonly currentValues: ReadonlyMap<bigint, Readonly<Record<string, boolean>>>;
  readonly forceUpdate?: readonly string[];
}

/**
 * `_get_menus_update_by_field` (:321-343): the events whose menu flag changed
 * (the pre-write split compared with the post-write values), or every event
 * when the field was written directly. Ids are returned in ascending order
 * like an Odoo recordset.
 */
export function getMenusUpdateByField(input: MenusUpdateInput): Record<string, bigint[]> {
  const forced = new Set(input.forceUpdate ?? []);
  const result: Record<string, bigint[]> = {};
  for (const field of MENU_UPDATE_FIELDS) {
    if (forced.has(field)) {
      result[field] = [...input.eventIds].sort((left, right) => Number(left - right));
      continue;
    }
    const split = input.split[field] ?? { activated: [], deactivated: [] };
    const changed = new Set<bigint>();
    for (const id of split.activated) {
      if (!input.currentValues.get(id)?.[field]) changed.add(id);
    }
    for (const id of split.deactivated) {
      if (input.currentValues.get(id)?.[field]) changed.add(id);
    }
    result[field] = [...changed].sort((left, right) => Number(left - right));
  }
  return result;
}

export type WebsiteMenuType = 'community' | 'introduction' | 'register' | 'other';

export interface WebsiteMenuEntry {
  readonly name: string;
  readonly url: string | null;
  readonly xmlId: string | null;
  readonly sequence: number;
  readonly menuType: WebsiteMenuType;
  readonly parentMenuType: WebsiteMenuType | null;
}

/**
 * `_get_website_menu_entries` (:345-365): the Home page template entry and the
 * Practical (/register) and Rooms (/community) URL entries for the event slug.
 */
export function getWebsiteMenuEntries(slug: string): WebsiteMenuEntry[] {
  return [
    {
      name: 'Home',
      url: null,
      xmlId: 'website_event.template_intro',
      sequence: 1,
      menuType: 'introduction',
      parentMenuType: null,
    },
    {
      name: 'Practical',
      url: '/event/' + slug + '/register',
      xmlId: null,
      sequence: 100,
      menuType: 'register',
      parentMenuType: null,
    },
    {
      name: 'Rooms',
      url: '/event/' + slug + '/community',
      xmlId: null,
      sequence: 80,
      menuType: 'community',
      parentMenuType: null,
    },
  ];
}

export interface WebsiteEventMenuRef {
  readonly id: bigint;
  readonly eventId: bigint;
  readonly menuType: string;
  /** website.menu ids reachable through view_id.page_ids.menu_ids. */
  readonly viewPageMenuIds: readonly bigint[];
}

export interface EventMenuUpdate {
  readonly eventId: bigint;
  readonly fields: readonly MenuUpdateField[];
}

export interface MenuUnlinkPlan {
  readonly eventMenuIds: readonly bigint[];
  readonly cascadedMenuIds: readonly bigint[];
  readonly directMenuIds: readonly bigint[];
  readonly eventUpdates: readonly EventMenuUpdate[];
}

export interface MenuUnlinkInput {
  readonly menuIds: readonly bigint[];
  readonly eventMenus: readonly WebsiteEventMenuRef[];
}

/**
 * `website.menu.unlink` (website_menu.py:12-43): the website event menus to
 * unlink, the menus their views cascade-delete, the remaining menus for the
 * direct unlink, and the event flags to reset afterwards.
 */
export function planMenuUnlink(input: MenuUnlinkInput): MenuUnlinkPlan {
  const cascaded = new Set<bigint>();
  for (const eventMenu of input.eventMenus) {
    for (const menuId of eventMenu.viewPageMenuIds) cascaded.add(menuId);
  }
  const cascadedMenuIds = [...cascaded].sort((left, right) => Number(left - right));
  const directMenuIds = [...input.menuIds]
    .filter((id) => !cascaded.has(id))
    .sort((left, right) => Number(left - right));

  const updates = new Map<bigint, MenuUpdateField[]>();
  for (const eventMenu of input.eventMenus) {
    for (const [menuType, field] of Object.entries(MENU_TYPE_FIELD_MATCHING)) {
      if (eventMenu.menuType !== menuType) continue;
      const fields = updates.get(eventMenu.eventId) ?? [];
      if (!fields.includes(field)) fields.push(field);
      updates.set(eventMenu.eventId, fields);
    }
  }
  const eventUpdates = [...updates.entries()].map(([eventId, fields]) => ({ eventId, fields }));

  return {
    eventMenuIds: input.eventMenus.map((eventMenu) => eventMenu.id),
    cascadedMenuIds,
    directMenuIds,
    eventUpdates,
  };
}

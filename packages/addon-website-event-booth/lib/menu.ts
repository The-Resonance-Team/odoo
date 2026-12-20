// Pure ports of website_event_booth's website menu behavior.
// Source: odoo-old/addons/website_event_booth/models/event_event.py (pinned
// 67611077d3ee):
//   _compute_booth_menu           :19-27
//   _get_menu_update_fields       :41-42
//   _update_website_menus         :44-48
//   _get_menu_type_field_matching :50-53
//   _get_website_menu_entries     :55-59
// Source: odoo-old/addons/website_event_booth/models/event_type.py:14-17
// Source: odoo-old/addons/website_event_booth/models/website_event_menu.py:10-11
// The ORM computes, the menu creates/unlinks and the writes stay in the caller.

/** The website.event.menu type added by this addon (website_event_menu.py:10-11). */
export const BOOTH_MENU_TYPE = 'booth';

/** The label of the added selection value (website_event_menu.py:10-11). */
export const BOOTH_MENU_TYPE_LABEL = 'Event Booth Menus';

/** The ondelete behavior of the added selection value (website_event_menu.py:10-11). */
export const BOOTH_MENU_ONDELETE = 'cascade';

/** The booth_menu_ids domain (event_event.py:15-17). */
export const BOOTH_MENU_DOMAIN = [['menu_type', '=', BOOTH_MENU_TYPE]] as const;

/**
 * One website menu entry, Odoo's six-tuple
 * (name, url, xml_id, sequence, menu_type, parent_menu_type) as a value.
 * Odoo's False is null; url and xml_id are exclusive.
 */
export interface WebsiteMenuEntry {
  readonly name: string;
  readonly url: string | null;
  readonly xmlId: string | null;
  readonly sequence: number;
  readonly menuType: string;
  readonly parentMenuType: string | null;
}

/**
 * `_compute_booth_menu` (event_event.py:19-27): a type change copies the
 * type's booth menu, otherwise turning the website menu on forces the booth
 * menu on, turning it off forces it off, and an unchanged event keeps its
 * value. The origin record gives the stored pre-write values.
 */
export interface EventBoothMenuInput {
  readonly eventTypeId: bigint | null;
  readonly originEventTypeId: bigint | null;
  /** The event type's booth_menu, read only when the type changed. */
  readonly eventTypeBoothMenu: boolean;
  readonly websiteMenu: boolean;
  readonly originWebsiteMenu: boolean;
  readonly boothMenu: boolean;
}

export function computeEventBoothMenu(input: EventBoothMenuInput): boolean {
  if (input.eventTypeId !== null && input.eventTypeId !== input.originEventTypeId) {
    return input.eventTypeBoothMenu;
  }
  if (input.websiteMenu && (input.websiteMenu !== input.originWebsiteMenu || !input.boothMenu)) {
    return true;
  }
  if (!input.websiteMenu) {
    return false;
  }
  return input.boothMenu;
}

/**
 * `event.type._compute_booth_menu` (event_type.py:14-17): the booth menu
 * follows the website menu.
 */
export function computeTypeBoothMenu(websiteMenu: boolean): boolean {
  return websiteMenu;
}

/**
 * `_get_menu_update_fields` (event_event.py:41-42): the super fields plus
 * booth_menu, appended in that order.
 */
export function getMenuUpdateFields(superFields: readonly string[]): readonly string[] {
  return [...superFields, 'booth_menu'];
}

/**
 * `_get_menu_type_field_matching` (event_event.py:50-53): the super map plus
 * the booth type, added last.
 */
export function getMenuTypeFieldMatching(
  superMatching: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> {
  return { ...superMatching, [BOOTH_MENU_TYPE]: 'booth_menu' };
}

/**
 * `_get_website_menu_entries` (event_event.py:55-59): the super entries plus
 * the exhibitor entry, a route menu at sequence 90. The translated name is the
 * caller's.
 */
export function getBoothWebsiteMenuEntries(
  superEntries: readonly WebsiteMenuEntry[],
  eventSlug: string,
): readonly WebsiteMenuEntry[] {
  return [
    ...superEntries,
    {
      name: 'Become exhibitor',
      url: `/event/${eventSlug}/booth`,
      xmlId: null,
      sequence: 90,
      menuType: BOOTH_MENU_TYPE,
      parentMenuType: null,
    },
  ];
}

/**
 * The guard of `_update_website_menus` (event_event.py:44-48): an event with a
 * root menu is updated when no field filter is given or it belongs to the
 * booth_menu filter. Odoo builds the filter recordset in
 * `_get_menus_update_by_field`; null is the no-filter call.
 */
export interface BoothMenuUpdateInput {
  readonly hasMenuId: boolean;
  readonly eventId: bigint;
  readonly boothMenuEventIds: readonly bigint[] | null;
}

export function shouldUpdateBoothMenuEntry(input: BoothMenuUpdateInput): boolean {
  if (!input.hasMenuId) {
    return false;
  }
  return input.boothMenuEventIds === null || input.boothMenuEventIds.includes(input.eventId);
}

/**
 * The decision of `_update_website_menu_entry` (website_event's
 * event_event.py:386-411) for the booth type: a flag on without existing menus
 * creates the booth entries, a flag off unlinks them, anything else does
 * nothing. The creates and unlinks are the caller's.
 */
export interface BoothMenuEntryPlanInput {
  readonly boothMenu: boolean;
  readonly existingMenuCount: number;
  readonly entries: readonly WebsiteMenuEntry[];
}

export type BoothMenuEntryPlan =
  | { readonly action: 'create'; readonly entries: readonly WebsiteMenuEntry[] }
  | { readonly action: 'unlink' }
  | { readonly action: 'none' };

export function planBoothMenuEntry(input: BoothMenuEntryPlanInput): BoothMenuEntryPlan {
  if (input.boothMenu && input.existingMenuCount === 0) {
    return {
      action: 'create',
      entries: input.entries.filter((entry) => entry.menuType === BOOTH_MENU_TYPE),
    };
  }
  if (!input.boothMenu) {
    return { action: 'unlink' };
  }
  return { action: 'none' };
}

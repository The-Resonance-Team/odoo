// Pure event.event and event.type exhibitor-menu behavior.
// Source: odoo-old/addons/website_event_exhibitor/models/event_event.py and
// models/event_type.py (pinned 67611077d3ee). Menus and recordsets stay with
// the caller.

/** `event.event._get_menu_update_fields` adds this field (:49-50). */
export const EXHIBITOR_MENU_FIELD = 'exhibitor_menu';

/** Sequence of the exhibitors menu entry (:66). */
export const EXHIBITOR_MENU_SEQUENCE = 60;

/** `website.event.menu.menu_type` selection value (:10-13). */
export const MENU_TYPE_EXHIBITOR = 'exhibitor';

/** Label of that selection value (:11). */
export const MENU_TYPE_EXHIBITOR_LABEL = 'Exhibitors Menus';

/** `ondelete` of that selection value (:12). */
export const MENU_TYPE_EXHIBITOR_ONDELETE = 'cascade';

/** `_compute_sponsor_count` (:21-25) given the read_group counts. */
export function computeSponsorCount(
  countsByEventId: ReadonlyMap<number, number>,
  eventId: number,
): number {
  return countsByEventId.get(eventId) ?? 0;
}

export interface ExhibitorMenuInput {
  readonly eventTypeId: number | null;
  readonly eventTypeIdOrigin: number | null;
  /** `event_type_id.exhibitor_menu`. */
  readonly eventTypeExhibitorMenu: boolean;
  readonly websiteMenu: boolean;
  readonly websiteMenuOrigin: boolean;
  readonly exhibitorMenu: boolean;
}

/**
 * `event.event._compute_exhibitor_menu` (:27-35): a changed event type wins,
 * then a changed website menu (or a false exhibitor menu) turns it on, and no
 * website menu turns it off; otherwise the value is unchanged.
 */
export function computeExhibitorMenu(input: ExhibitorMenuInput): boolean {
  if (input.eventTypeId && input.eventTypeId !== input.eventTypeIdOrigin) {
    return input.eventTypeExhibitorMenu;
  }
  if (
    input.websiteMenu &&
    (input.websiteMenu !== input.websiteMenuOrigin || !input.exhibitorMenu)
  ) {
    return true;
  }
  if (!input.websiteMenu) return false;
  return input.exhibitorMenu;
}

/** `event.type._compute_exhibitor_menu` (event_type.py:15-18). */
export function computeEventTypeExhibitorMenu(websiteMenu: boolean): boolean {
  return websiteMenu;
}

/** `_get_menu_update_fields` (:49-50): the inherited fields plus exhibitor_menu. */
export function addExhibitorMenuField(fields: readonly string[]): string[] {
  return [...fields, EXHIBITOR_MENU_FIELD];
}

/** `_get_menu_type_field_matching` (:58-61): menu type 'exhibitor' maps to its field. */
export function addExhibitorMenuTypeField(
  matching: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...matching, [MENU_TYPE_EXHIBITOR]: EXHIBITOR_MENU_FIELD };
}

/** `_get_website_menu_entries` exhibitor tuple (:63-66). */
export type WebsiteMenuEntry = readonly [
  label: string,
  url: string,
  newWindow: boolean,
  sequence: number,
  menuType: string,
  isVisible: boolean,
];

/** The exhibitor entry appended to the event's website menu entries. */
export function exhibitorMenuEntry(label: string, eventSlug: string): WebsiteMenuEntry {
  return [
    label,
    `/event/${eventSlug}/exhibitors`,
    false,
    EXHIBITOR_MENU_SEQUENCE,
    MENU_TYPE_EXHIBITOR,
    false,
  ];
}

export interface MenuUpdateInput {
  readonly hasMenu: boolean;
  /** `menus_update_by_field`: field name to the event ids to update, or null for all. */
  readonly menusUpdateByField: Readonly<Record<string, readonly number[]>> | null;
  readonly eventId: number;
}

/** `_update_website_menus` exhibitor guard (event_event.py:52-56). */
export function shouldUpdateExhibitorMenuEntry(input: MenuUpdateInput): boolean {
  if (!input.hasMenu) return false;
  if (!input.menusUpdateByField) return true;
  return (input.menusUpdateByField[EXHIBITOR_MENU_FIELD] ?? []).includes(input.eventId);
}

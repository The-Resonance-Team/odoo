// Pure ports of website_event_track website-menu behavior.
// Source: odoo-old/addons/website_event_track/models (pinned 67611077d3ee):
//   event_event.py: _get_menu_update_fields :115-116
//                 _update_website_menus :118-124
//                 _get_menu_type_field_matching :126-129
//                 _get_website_menu_entries :131-139
//                 copy_event_menus :110-113
//   website_menu.py: unlink :10-31
// The unlink and the writes are the caller's.

export type MenuType = 'track' | 'track_proposal' | string;

export interface WebsiteMenuEntry {
  readonly name: string;
  readonly url: string;
  readonly isNewPage: boolean;
  readonly sequence: number;
  readonly menuType: MenuType;
  readonly field: string | false;
}

/**
 * `_get_website_menu_entries` (event_event.py:131-139) track entries: a
 * placeholder Talks entry, Talks, Agenda and Propose a talk, appended after
 * the website_event entries. Translations are not ported.
 */
export function getWebsiteMenuEntries(
  eventSlug: string,
  base: readonly WebsiteMenuEntry[] = [],
): WebsiteMenuEntry[] {
  return [
    ...base,
    { name: 'Talks', url: '#', isNewPage: false, sequence: 10, menuType: 'track', field: false },
    {
      name: 'Talks',
      url: `/event/${eventSlug}/track`,
      isNewPage: false,
      sequence: 10,
      menuType: 'track',
      field: 'track',
    },
    {
      name: 'Agenda',
      url: `/event/${eventSlug}/agenda`,
      isNewPage: false,
      sequence: 15,
      menuType: 'track',
      field: 'track',
    },
    {
      name: 'Propose a talk',
      url: `/event/${eventSlug}/track_proposal`,
      isNewPage: false,
      sequence: 20,
      menuType: 'track_proposal',
      field: 'track',
    },
  ];
}

/** `_get_menu_update_fields` (event_event.py:115-116). */
export function getMenuUpdateFields(base: readonly string[]): string[] {
  return [...base, 'website_track', 'website_track_proposal'];
}

/** `_get_menu_type_field_matching` (event_event.py:126-129). */
export function getMenuTypeFieldMatching(
  base: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...base, track_proposal: 'website_track_proposal' };
}

export interface WebsiteEventMenuRef {
  readonly menuId: number;
  readonly eventId: number;
  readonly menuType: MenuType;
  readonly menuUrl: string;
}

export interface EventMenuUpdate {
  readonly eventId: number;
  readonly fields: readonly string[];
}

/**
 * `website.menu.unlink` (website_menu.py:10-31): only a removed `track` menu
 * whose url contains '/track' disables the event's `website_track` (the
 * agenda page also has menu_type 'track', hence the url check). Proposals are
 * not touched.
 */
export function planMenuUnlink(input: {
  readonly menuIds: readonly number[];
  readonly websiteEventMenus: readonly WebsiteEventMenuRef[];
}): EventMenuUpdate[] {
  const removed = new Set(input.menuIds);
  const updates = new Map<number, string[]>();
  for (const eventMenu of input.websiteEventMenus) {
    if (!removed.has(eventMenu.menuId)) continue;
    if (eventMenu.menuType !== 'track' || !eventMenu.menuUrl.includes('/track')) continue;
    const fields = updates.get(eventMenu.eventId) ?? [];
    if (!fields.includes('website_track')) fields.push('website_track');
    updates.set(eventMenu.eventId, fields);
  }
  return [...updates].map(([eventId, fields]) => ({ eventId, fields }));
}

export interface WebsiteMenuUpdate {
  readonly field: 'website_track' | 'website_track_proposal';
  readonly menuType: 'track' | 'track_proposal';
}

/**
 * `_update_website_menus` (event_event.py:118-124): with no field filter both
 * entries are updated; otherwise only the events listed per field. A menu is
 * required for either.
 */
export function planWebsiteMenuUpdates(input: {
  readonly eventId: number;
  readonly hasMenu: boolean;
  readonly websiteTrack: boolean;
  readonly websiteTrackProposal: boolean;
  readonly menusUpdateByField?: Readonly<Record<string, readonly number[]>> | null;
}): WebsiteMenuUpdate[] {
  if (!input.hasMenu) return [];
  const updates: WebsiteMenuUpdate[] = [];
  const filter = input.menusUpdateByField;
  const wanted = (field: string) => !filter || (filter[field] ?? []).includes(input.eventId);
  if (input.websiteTrack && wanted('website_track')) {
    updates.push({ field: 'website_track', menuType: 'track' });
  }
  if (input.websiteTrackProposal && wanted('website_track_proposal')) {
    updates.push({ field: 'website_track_proposal', menuType: 'track_proposal' });
  }
  return updates;
}

/** `copy_event_menus` (event_event.py:110-113): new menus hang under the event menu. */
export function planCopiedEventMenus(input: {
  readonly newEventMenuId: number;
  readonly trackMenuIds: readonly number[];
  readonly trackProposalMenuIds: readonly number[];
}): { readonly menuId: number; readonly parentId: number }[] {
  return [...input.trackMenuIds, ...input.trackProposalMenuIds].map((menuId) => ({
    menuId,
    parentId: input.newEventMenuId,
  }));
}

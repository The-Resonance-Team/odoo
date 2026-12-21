// Pure ports of the website event menu save and page copy values.
// Source: odoo-old/addons/website_event/models/website_menu.py (pinned
// 67611077d3ee)
//   save :45-120
// and odoo-old/addons/website_event/models/website_event_menu.py
//   copy :25-58
// and odoo-old/addons/website_event/models/website.py
//   new_page view key :38-41
// The ORM browses, creates, writes and copies stay in the caller.

export interface NewMenuPageUrlInput {
  /** `event.website_url`. */
  readonly eventUrl: string;
  /** `website.menu.url` of the new menu. */
  readonly url: string | null;
  readonly now: Date;
}

/**
 * `website.menu.save` URL adaptation (website_menu.py:100-111): the event URL
 * without its trailing slash, then /page/ and the menu URL without leading
 * slashes. A blank or '#' URL becomes 't<timestamp>' to avoid slug syntax.
 */
export function buildNewMenuPageUrl(input: NewMenuPageUrlInput): string {
  const eventUrl = input.eventUrl.replace(/\/+$/, '');
  let menuUrl = (input.url ?? '').replace(/^\/+/, '');
  if (!menuUrl || menuUrl === '#') {
    menuUrl = 't' + Math.trunc(input.now.getTime() / 1000);
  }
  return eventUrl + '/page/' + menuUrl;
}
export interface WebsiteMenuSaveEntry {
  /** The id after the parent save: entries created by it now have an integer id. */
  readonly id: bigint;
  readonly parentId: bigint | null;
  readonly url: string | null;
}

export interface SavedMenuGroup {
  readonly parentId: bigint;
  readonly menus: readonly WebsiteMenuSaveEntry[];
}

/**
 * `website.menu.save` grouping (website_menu.py:88-108): menus with a parent,
 * grouped by parent id, keeping only the entries created by this save (their
 * id was not in the pre-save integer ids). Parent order is first appearance.
 */
export function groupNewMenusByParent(
  data: readonly WebsiteMenuSaveEntry[],
  oldMenuIds: readonly bigint[],
): SavedMenuGroup[] {
  const oldIds = new Set(oldMenuIds);
  const groups = new Map<bigint, WebsiteMenuSaveEntry[]>();
  for (const menu of data) {
    if (menu.parentId === null) continue;
    const group = groups.get(menu.parentId) ?? [];
    group.push(menu);
    groups.set(menu.parentId, group);
  }
  const result: SavedMenuGroup[] = [];
  for (const [parentId, menus] of groups) {
    const newMenus = menus.filter((menu) => !oldIds.has(menu.id));
    if (newMenus.length > 0) result.push({ parentId, menus: newMenus });
  }
  return result;
}

export interface EventMenuOwner {
  readonly eventId: bigint;
  readonly eventWebsiteUrl: string;
}

export interface NewMenuPlanInput {
  readonly groups: readonly SavedMenuGroup[];
  /** website.menu browse(id).url. */
  readonly menuUrlOf: (menuId: bigint) => string | null;
  /** Walk a menu to its top-most parent. */
  readonly topParentOf: (menuId: bigint) => bigint;
  /** website.event.menu search on the top parent's children. */
  readonly eventMenuForTopParent: (topParentId: bigint) => EventMenuOwner | null;
  readonly now: Date;
}

export interface NewMenuPlan {
  readonly menuUpdates: readonly { menuId: bigint; url: string }[];
  readonly eventMenuValues: readonly { menuId: bigint; eventId: bigint; menuType: 'other' }[];
}

/**
 * `website.menu.save` event side (website_menu.py:88-120): force each new
 * submenu URL into the event pages and create its website.event.menu value
 * when the top-most parent belongs to an event.
 */
export function planNewEventMenus(input: NewMenuPlanInput): NewMenuPlan {
  const menuUpdates: { menuId: bigint; url: string }[] = [];
  const eventMenuValues: { menuId: bigint; eventId: bigint; menuType: 'other' }[] = [];
  for (const group of input.groups) {
    const topParentId = input.topParentOf(group.parentId);
    const owner = input.eventMenuForTopParent(topParentId);
    if (!owner) continue;
    for (const menu of group.menus) {
      const url = buildNewMenuPageUrl({
        eventUrl: owner.eventWebsiteUrl,
        url: menu.url ?? input.menuUrlOf(menu.id),
        now: input.now,
      });
      menuUpdates.push({ menuId: menu.id, url });
      eventMenuValues.push({ menuId: menu.id, eventId: owner.eventId, menuType: 'other' });
    }
  }
  return { menuUpdates, eventMenuValues };
}

export interface EventPageViewKeyInput {
  readonly eventName: string;
  /** The new page name, e.g. 'event-1/page/home-test'. */
  readonly name: string;
}

/**
 * `website.new_page` event key (website.py:38-41): website_event.<event
 * name>-<last page segment>, unique per event and page.
 */
export function computeEventPageViewKey(input: EventPageViewKeyInput): string {
  return 'website_event.' + input.eventName + '-' + input.name.split('/').pop();
}

export interface CopiedEventMenuValuesInput {
  readonly oldViewKey: string;
  /** `ir.http._slug(new_event)`. */
  readonly eventSlug: string;
  readonly now: Date;
  readonly oldMenuPageId: bigint | null;
}

export interface CopiedEventMenuValues {
  readonly viewKey: string;
  readonly url: string;
  readonly copyPage: boolean;
}

/**
 * `website.event.menu.copy` values (website_event_menu.py:25-58): a unique
 * timestamped view key, the new event page URL, and whether the menu page is
 * copied with it.
 */
export function computeCopiedEventMenuValues(
  input: CopiedEventMenuValuesInput,
): CopiedEventMenuValues {
  const viewKey = input.oldViewKey + '-t' + Math.trunc(input.now.getTime() / 1000);
  const url = '/event/' + input.eventSlug + '/page/' + viewKey.split('.').pop();
  return { viewKey, url, copyPage: Boolean(input.oldMenuPageId) };
}

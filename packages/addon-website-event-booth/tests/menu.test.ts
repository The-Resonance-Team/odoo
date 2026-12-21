import { describe, expect, test } from 'bun:test';

import {
  BOOTH_MENU_DOMAIN,
  BOOTH_MENU_ONDELETE,
  BOOTH_MENU_TYPE,
  BOOTH_MENU_TYPE_LABEL,
  computeEventBoothMenu,
  computeTypeBoothMenu,
  getBoothWebsiteMenuEntries,
  getMenuTypeFieldMatching,
  getMenuUpdateFields,
  planBoothMenuEntry,
  shouldUpdateBoothMenuEntry,
  type WebsiteMenuEntry,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth/models/event_event.py
// and event_type.py, website_event_menu.py (pinned 67611077d3ee).

const homeEntry: WebsiteMenuEntry = {
  name: 'Home',
  url: null,
  xmlId: 'website_event.template_intro',
  sequence: 1,
  menuType: 'introduction',
  parentMenuType: null,
};

describe('_compute_booth_menu (event_event.py:19-27)', () => {
  const base = {
    eventTypeId: null,
    originEventTypeId: null,
    eventTypeBoothMenu: false,
    websiteMenu: false,
    originWebsiteMenu: false,
    boothMenu: false,
  };

  test('a type change copies the type booth menu first', () => {
    expect(
      computeEventBoothMenu({
        ...base,
        eventTypeId: 5n,
        originEventTypeId: 4n,
        eventTypeBoothMenu: true,
      }),
    ).toBe(true);
    // The type branch wins even when the website menu is off.
    expect(
      computeEventBoothMenu({
        ...base,
        eventTypeId: 5n,
        originEventTypeId: 4n,
        eventTypeBoothMenu: false,
        websiteMenu: true,
        boothMenu: true,
      }),
    ).toBe(false);
  });

  test('the same type id is not a type change', () => {
    expect(
      computeEventBoothMenu({
        ...base,
        eventTypeId: 5n,
        originEventTypeId: 5n,
        eventTypeBoothMenu: true,
        websiteMenu: false,
        boothMenu: false,
      }),
    ).toBe(false);
  });

  test('turning the website menu on turns the booth menu on', () => {
    expect(computeEventBoothMenu({ ...base, websiteMenu: true, originWebsiteMenu: false })).toBe(
      true,
    );
    // No change but the booth menu is off: still forced on.
    expect(
      computeEventBoothMenu({
        ...base,
        websiteMenu: true,
        originWebsiteMenu: true,
        boothMenu: false,
      }),
    ).toBe(true);
  });

  test('turning the website menu off turns the booth menu off', () => {
    expect(
      computeEventBoothMenu({
        ...base,
        websiteMenu: false,
        originWebsiteMenu: true,
        boothMenu: true,
      }),
    ).toBe(false);
  });

  test('an unchanged event keeps its booth menu', () => {
    expect(
      computeEventBoothMenu({
        ...base,
        websiteMenu: true,
        originWebsiteMenu: true,
        boothMenu: true,
      }),
    ).toBe(true);
  });
});

describe('event.type._compute_booth_menu (event_type.py:14-17)', () => {
  test('the booth menu follows the website menu', () => {
    expect(computeTypeBoothMenu(true)).toBe(true);
    expect(computeTypeBoothMenu(false)).toBe(false);
  });
});

describe('menu field helpers (event_event.py:41-53)', () => {
  test('_get_menu_update_fields appends booth_menu', () => {
    expect(getMenuUpdateFields(['community_menu', 'introduction_menu', 'register_menu'])).toEqual([
      'community_menu',
      'introduction_menu',
      'register_menu',
      'booth_menu',
    ]);
    expect(getMenuUpdateFields([])).toEqual(['booth_menu']);
  });

  test('_get_menu_type_field_matching adds the booth type last', () => {
    const matching = getMenuTypeFieldMatching({
      community: 'community_menu',
      introduction: 'introduction_menu',
      register: 'register_menu',
    });
    expect(Object.entries(matching)).toEqual([
      ['community', 'community_menu'],
      ['introduction', 'introduction_menu'],
      ['register', 'register_menu'],
      ['booth', 'booth_menu'],
    ]);
  });
});

describe('_get_website_menu_entries (event_event.py:55-59)', () => {
  test('appends the exhibitor entry at sequence 90', () => {
    const entries = getBoothWebsiteMenuEntries([homeEntry], 'my-event');
    expect(entries).toEqual([
      homeEntry,
      {
        name: 'Become exhibitor',
        url: '/event/my-event/booth',
        xmlId: null,
        sequence: 90,
        menuType: 'booth',
        parentMenuType: null,
      },
    ]);
  });
});

describe('menu update guard and entry plan (event_event.py:44-48)', () => {
  test('an event without a root menu is never updated', () => {
    expect(
      shouldUpdateBoothMenuEntry({ hasMenuId: false, eventId: 1n, boothMenuEventIds: null }),
    ).toBe(false);
  });

  test('without a filter every event with a menu is updated', () => {
    expect(
      shouldUpdateBoothMenuEntry({ hasMenuId: true, eventId: 1n, boothMenuEventIds: null }),
    ).toBe(true);
  });

  test('with a filter only the listed events are updated', () => {
    expect(
      shouldUpdateBoothMenuEntry({ hasMenuId: true, eventId: 1n, boothMenuEventIds: [1n] }),
    ).toBe(true);
    expect(
      shouldUpdateBoothMenuEntry({ hasMenuId: true, eventId: 2n, boothMenuEventIds: [1n] }),
    ).toBe(false);
  });

  test('a flag on without menus creates the booth entries only', () => {
    const entries = getBoothWebsiteMenuEntries([homeEntry], 'my-event');
    expect(planBoothMenuEntry({ boothMenu: true, existingMenuCount: 0, entries })).toEqual({
      action: 'create',
      entries: [entries[1]],
    });
  });

  test('a flag on with menus does nothing', () => {
    expect(
      planBoothMenuEntry({
        boothMenu: true,
        existingMenuCount: 1,
        entries: getBoothWebsiteMenuEntries([], 'my-event'),
      }),
    ).toEqual({ action: 'none' });
  });

  test('a flag off unlinks the menus', () => {
    expect(
      planBoothMenuEntry({
        boothMenu: false,
        existingMenuCount: 1,
        entries: getBoothWebsiteMenuEntries([], 'my-event'),
      }),
    ).toEqual({ action: 'unlink' });
  });
});

describe('website.event.menu booth type (website_event_menu.py:10-11)', () => {
  test('the selection value, its label and its ondelete', () => {
    expect(BOOTH_MENU_TYPE).toBe('booth');
    expect(BOOTH_MENU_TYPE_LABEL).toBe('Event Booth Menus');
    expect(BOOTH_MENU_ONDELETE).toBe('cascade');
  });

  test('the booth_menu_ids domain', () => {
    // event_event.py:15-17: domain=[('menu_type', '=', 'booth')]
    expect(BOOTH_MENU_DOMAIN).toEqual([['menu_type', '=', 'booth']]);
  });
});

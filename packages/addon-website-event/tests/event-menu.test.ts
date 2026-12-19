import { describe, expect, test } from 'bun:test';

import {
  buildNewMenuPageUrl,
  computeCopiedEventMenuValues,
  computeEventPageViewKey,
  getMenusUpdateByField,
  getWebsiteMenuEntries,
  groupNewMenusByParent,
  MENU_TYPE_FIELD_MATCHING,
  MENU_UPDATE_FIELDS,
  planMenuUnlink,
  planNewEventMenus,
  splitMenusStateByField,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/event_event.py:286-365,
// website_menu.py:12-120 and website_event_menu.py:25-58 (pinned
// 67611077d3ee).
// Odoo tests: odoo-old/addons/website_event/tests/test_event_menus.py

const dt = (iso: string): Date => new Date(iso);

describe('menu state fields (:286-319)', () => {
  test('the update fields and their menu types', () => {
    expect(MENU_UPDATE_FIELDS).toEqual(['community_menu', 'introduction_menu', 'register_menu']);
    expect(MENU_TYPE_FIELD_MATCHING).toEqual({
      community: 'community_menu',
      introduction: 'introduction_menu',
      register: 'register_menu',
    });
  });

  test('events are split by menu flag', () => {
    expect(
      splitMenusStateByField([
        { id: 2n, values: { community_menu: false, introduction_menu: true } },
        { id: 1n, values: { community_menu: true, introduction_menu: false } },
      ]),
    ).toEqual({
      community_menu: { activated: [1n], deactivated: [2n] },
      introduction_menu: { activated: [2n], deactivated: [1n] },
      register_menu: { activated: [], deactivated: [1n, 2n] },
    });
  });
});

describe('getMenusUpdateByField (:321-343)', () => {
  const split = {
    community_menu: { activated: [1n], deactivated: [2n] },
    introduction_menu: { activated: [], deactivated: [] },
    register_menu: { activated: [], deactivated: [] },
  };
  const currentValues = new Map([
    [1n, { community_menu: false }],
    [2n, { community_menu: true }],
    [3n, { community_menu: false }],
  ]);

  test('only events whose flag changed are updated', () => {
    // 1 was activated before and is false now, 2 was deactivated and is true now.
    expect(getMenusUpdateByField({ eventIds: [1n, 2n, 3n], split, currentValues })).toEqual({
      community_menu: [1n, 2n],
      introduction_menu: [],
      register_menu: [],
    });
  });

  test('a directly written field forces every event', () => {
    expect(
      getMenusUpdateByField({
        eventIds: [3n, 1n],
        split,
        currentValues,
        forceUpdate: ['register_menu'],
      }).register_menu,
    ).toEqual([1n, 3n]);
  });
});

describe('getWebsiteMenuEntries (:345-365)', () => {
  test('Home, Practical and Rooms entries', () => {
    // test_event_menus.py _get_menus: {'Home', 'Practical', 'Rooms'}
    expect(getWebsiteMenuEntries('test-event-1')).toEqual([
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
        url: '/event/test-event-1/register',
        xmlId: null,
        sequence: 100,
        menuType: 'register',
        parentMenuType: null,
      },
      {
        name: 'Rooms',
        url: '/event/test-event-1/community',
        xmlId: null,
        sequence: 80,
        menuType: 'community',
        parentMenuType: null,
      },
    ]);
  });
});

describe('planMenuUnlink (website_menu.py:12-43)', () => {
  test('cascaded menus are left to the event menu unlink', () => {
    // test_event_menus.py test_menu_deletion: unlinking a menu unlinks its
    // website.event.menu, whose views cascade the pages and menus.
    expect(
      planMenuUnlink({
        menuIds: [10n, 11n, 12n],
        eventMenus: [
          { id: 100n, eventId: 1n, menuType: 'community', viewPageMenuIds: [11n] },
          { id: 101n, eventId: 1n, menuType: 'introduction', viewPageMenuIds: [] },
        ],
      }),
    ).toEqual({
      eventMenuIds: [100n, 101n],
      cascadedMenuIds: [11n],
      directMenuIds: [10n, 12n],
      eventUpdates: [{ eventId: 1n, fields: ['community_menu', 'introduction_menu'] }],
    });
  });
});

describe('buildNewMenuPageUrl (website_menu.py:100-111)', () => {
  const now = dt('2020-09-13T12:26:40Z');
  test('a submenu lives under the event page path', () => {
    expect(buildNewMenuPageUrl({ eventUrl: '/event/test-1/', url: '/newpage', now })).toBe(
      '/event/test-1/page/newpage',
    );
  });

  test('a blank or # URL becomes a timestamped one', () => {
    expect(buildNewMenuPageUrl({ eventUrl: '/event/test-1', url: '', now })).toBe(
      '/event/test-1/page/t1600000000',
    );
    expect(buildNewMenuPageUrl({ eventUrl: '/event/test-1', url: '#', now })).toBe(
      '/event/test-1/page/t1600000000',
    );
  });
});

describe('groupNewMenusByParent and planNewEventMenus (website_menu.py:88-120)', () => {
  const data = [
    { id: 5n, parentId: 1n, url: '/old' },
    { id: 9n, parentId: 1n, url: '/new' },
    { id: 7n, parentId: null, url: '/root' },
    { id: 8n, parentId: 2n, url: '' },
  ];

  test('only the menus created by the save are grouped', () => {
    expect(groupNewMenusByParent(data, [5n])).toEqual([
      { parentId: 1n, menus: [{ id: 9n, parentId: 1n, url: '/new' }] },
      { parentId: 2n, menus: [{ id: 8n, parentId: 2n, url: '' }] },
    ]);
  });

  test('a new submenu of an event is forced into the event pages', () => {
    expect(
      planNewEventMenus({
        groups: [
          { parentId: 1n, menus: [{ id: 9n, parentId: 1n, url: '/new' }] },
          { parentId: 2n, menus: [{ id: 8n, parentId: 2n, url: '' }] },
        ],
        menuUrlOf: () => '/fallback',
        topParentOf: (menuId) => (menuId === 1n ? 100n : 200n),
        eventMenuForTopParent: (topParentId) =>
          topParentId === 100n ? { eventId: 3n, eventWebsiteUrl: '/event/e-3' } : null,
        now: dt('2020-09-13T12:26:40Z'),
      }),
    ).toEqual({
      menuUpdates: [{ menuId: 9n, url: '/event/e-3/page/new' }],
      eventMenuValues: [{ menuId: 9n, eventId: 3n, menuType: 'other' }],
    });
  });
});

describe('event page keys and copies (website.py:38-41, website_event_menu.py:25-58)', () => {
  test('the view key is unique per event and page', () => {
    expect(
      computeEventPageViewKey({ eventName: 'TestEvent', name: 'event-12/page/home-test' }),
    ).toBe('website_event.TestEvent-home-test');
  });

  test('a copied menu gets a timestamped view key and page URL', () => {
    // test_event_menus.py test_menu_copy / test_submenu_url_uniqueness.
    expect(
      computeCopiedEventMenuValues({
        oldViewKey: 'website_event.template_intro',
        eventSlug: 'test-event-2',
        now: dt('2020-09-13T12:26:40Z'),
        oldMenuPageId: 4n,
      }),
    ).toEqual({
      viewKey: 'website_event.template_intro-t1600000000',
      url: '/event/test-event-2/page/template_intro-t1600000000',
      copyPage: true,
    });
  });

  test('a menu without a page does not copy one', () => {
    expect(
      computeCopiedEventMenuValues({
        oldViewKey: 'website_event.intro-test',
        eventSlug: 'test-event-2',
        now: dt('2020-09-13T12:26:40Z'),
        oldMenuPageId: null,
      }).copyPage,
    ).toBe(false);
  });
});

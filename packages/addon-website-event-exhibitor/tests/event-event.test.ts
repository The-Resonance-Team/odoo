import { describe, expect, test } from 'bun:test';

import {
  addExhibitorMenuField,
  addExhibitorMenuTypeField,
  computeEventTypeExhibitorMenu,
  computeExhibitorMenu,
  computeSponsorCount,
  EXHIBITOR_MENU_FIELD,
  EXHIBITOR_MENU_SEQUENCE,
  exhibitorMenuEntry,
  MENU_TYPE_EXHIBITOR,
  MENU_TYPE_EXHIBITOR_LABEL,
  MENU_TYPE_EXHIBITOR_ONDELETE,
  shouldUpdateExhibitorMenuEntry,
} from '../index';
import type { ExhibitorMenuInput } from '../index';

// Source: odoo-old/addons/website_event_exhibitor/models/event_event.py,
// event_type.py and website_event_menu.py (pinned 67611077d3ee).

const menuInput = (overrides: Partial<ExhibitorMenuInput> = {}): ExhibitorMenuInput => ({
  eventTypeId: null,
  eventTypeIdOrigin: null,
  eventTypeExhibitorMenu: false,
  websiteMenu: false,
  websiteMenuOrigin: false,
  exhibitorMenu: false,
  ...overrides,
});

describe('computeExhibitorMenu (:27-35)', () => {
  test('a changed event type takes the type value', () => {
    expect(
      computeExhibitorMenu(
        menuInput({
          eventTypeId: 2,
          eventTypeIdOrigin: 1,
          eventTypeExhibitorMenu: false,
          websiteMenu: true,
          exhibitorMenu: true,
        }),
      ),
    ).toBe(false);
    expect(
      computeExhibitorMenu(
        menuInput({ eventTypeId: 2, eventTypeIdOrigin: null, eventTypeExhibitorMenu: true }),
      ),
    ).toBe(true);
  });

  test('an unchanged event type does not take it', () => {
    expect(
      computeExhibitorMenu(
        menuInput({
          eventTypeId: 2,
          eventTypeIdOrigin: 2,
          eventTypeExhibitorMenu: false,
          websiteMenu: true,
          websiteMenuOrigin: true,
          exhibitorMenu: true,
        }),
      ),
    ).toBe(true);
  });

  test('a website menu turns it on when it changed or exhibitor menu is off', () => {
    expect(computeExhibitorMenu(menuInput({ websiteMenu: true, websiteMenuOrigin: false }))).toBe(
      true,
    );
    expect(
      computeExhibitorMenu(
        menuInput({ websiteMenu: true, websiteMenuOrigin: true, exhibitorMenu: false }),
      ),
    ).toBe(true);
    expect(
      computeExhibitorMenu(
        menuInput({ websiteMenu: true, websiteMenuOrigin: true, exhibitorMenu: true }),
      ),
    ).toBe(true);
  });

  test('no website menu turns it off', () => {
    expect(computeExhibitorMenu(menuInput({ websiteMenu: false, exhibitorMenu: true }))).toBe(
      false,
    );
  });
});

describe('computeEventTypeExhibitorMenu (event_type.py:15-18)', () => {
  test('mirrors the website menu', () => {
    expect(computeEventTypeExhibitorMenu(true)).toBe(true);
    expect(computeEventTypeExhibitorMenu(false)).toBe(false);
  });
});

describe('computeSponsorCount (:21-25)', () => {
  test('the grouped count, 0 without one', () => {
    const counts = new Map<number, number>([
      [1, 4],
      [2, 0],
    ]);
    expect(computeSponsorCount(counts, 1)).toBe(4);
    expect(computeSponsorCount(counts, 2)).toBe(0);
    expect(computeSponsorCount(counts, 3)).toBe(0);
  });
});

describe('menu field helpers', () => {
  test('_get_menu_update_fields appends exhibitor_menu (:49-50)', () => {
    expect(addExhibitorMenuField(['website_menu', 'menu_id'])).toEqual([
      'website_menu',
      'menu_id',
      EXHIBITOR_MENU_FIELD,
    ]);
  });

  test('_get_menu_type_field_matching maps exhibitor (:58-61)', () => {
    expect(addExhibitorMenuTypeField({ intro: 'intro_menu' })).toEqual({
      intro: 'intro_menu',
      exhibitor: EXHIBITOR_MENU_FIELD,
    });
  });

  test('the website menu entry tuple (:63-66)', () => {
    expect(exhibitorMenuEntry('Exhibitors list', 'my-event')).toEqual([
      'Exhibitors list',
      '/event/my-event/exhibitors',
      false,
      60,
      'exhibitor',
      false,
    ]);
    expect(EXHIBITOR_MENU_SEQUENCE).toBe(60);
  });
});

describe('shouldUpdateExhibitorMenuEntry (:52-56)', () => {
  test('needs a menu, then the field filter', () => {
    expect(
      shouldUpdateExhibitorMenuEntry({ hasMenu: false, menusUpdateByField: null, eventId: 1 }),
    ).toBe(false);
    expect(
      shouldUpdateExhibitorMenuEntry({ hasMenu: true, menusUpdateByField: null, eventId: 1 }),
    ).toBe(true);
    expect(
      shouldUpdateExhibitorMenuEntry({
        hasMenu: true,
        menusUpdateByField: { exhibitor_menu: [1, 2] },
        eventId: 1,
      }),
    ).toBe(true);
    expect(
      shouldUpdateExhibitorMenuEntry({
        hasMenu: true,
        menusUpdateByField: { exhibitor_menu: [2] },
        eventId: 1,
      }),
    ).toBe(false);
    expect(
      shouldUpdateExhibitorMenuEntry({
        hasMenu: true,
        menusUpdateByField: { website_menu: [1] },
        eventId: 1,
      }),
    ).toBe(false);
  });
});

describe('website.event.menu selection (website_event_menu.py:10-13)', () => {
  test('exhibitor is a cascading menu type', () => {
    expect(MENU_TYPE_EXHIBITOR).toBe('exhibitor');
    expect(MENU_TYPE_EXHIBITOR_LABEL).toBe('Exhibitors Menus');
    expect(MENU_TYPE_EXHIBITOR_ONDELETE).toBe('cascade');
  });
});

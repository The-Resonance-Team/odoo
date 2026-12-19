import { describe, expect, test } from 'bun:test';

import {
  buildParticipationDomain,
  checkWebsiteId,
  computeCommunityMenu,
  computeEventRegisterUrl,
  computeEventShareUrl,
  computeIsParticipating,
  computeIsVisibleOnWebsite,
  computeTimeData,
  computeWebsiteMenu,
  computeWebsiteMenuData,
  computeWebsiteUrl,
  searchIsParticipating,
  searchIsVisibleOnWebsite,
  selectTrackingSubtype,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/event_event.py
// (pinned 67611077d3ee), line ranges named per describe.
// Odoo tests: odoo-old/addons/website_event/tests/test_event_internals.py

const dt = (iso: string): Date => new Date(iso);

describe('computeIsVisibleOnWebsite and search (:162-183)', () => {
  // test_event_internals.py (test_website_visibility_*): public events are
  // visible to everyone, link-only ones only to participants, logged-users
  // ones to logged users.
  test('public events are visible to everyone', () => {
    expect(
      computeIsVisibleOnWebsite({
        websiteVisibility: 'public',
        isParticipating: false,
        isPublicUser: true,
      }),
    ).toBe(true);
  });

  test('link-only events are visible to participants', () => {
    const base = { websiteVisibility: 'link', isPublicUser: true } as const;
    expect(computeIsVisibleOnWebsite({ ...base, isParticipating: false })).toBe(false);
    expect(computeIsVisibleOnWebsite({ ...base, isParticipating: true })).toBe(true);
  });

  test('logged-users events are visible to logged users', () => {
    const base = { websiteVisibility: 'logged_users', isParticipating: false } as const;
    expect(computeIsVisibleOnWebsite({ ...base, isPublicUser: true })).toBe(false);
    expect(computeIsVisibleOnWebsite({ ...base, isPublicUser: false })).toBe(true);
    expect(computeIsVisibleOnWebsite({ ...base, isParticipating: true, isPublicUser: true })).toBe(
      true,
    );
  });

  test('the search domain depends on the user', () => {
    expect(searchIsVisibleOnWebsite('in', true)).toEqual([
      '|',
      ['is_participating', '=', true],
      ['website_visibility', 'in', ['public']],
    ]);
    expect(searchIsVisibleOnWebsite('in', false)).toEqual([
      '|',
      ['is_participating', '=', true],
      ['website_visibility', 'in', ['public', 'logged_users']],
    ]);
    expect(searchIsVisibleOnWebsite('=', true)).toBeNull();
  });
});

describe('participation domain (:126-159)', () => {
  test('the public without a visitor has no information', () => {
    expect(buildParticipationDomain({ isPublicUser: true, hasVisitor: false })).toBeNull();
  });

  test('a visitor matches registrations by visitor', () => {
    expect(
      buildParticipationDomain({ isPublicUser: true, hasVisitor: true, visitorId: 10n }),
    ).toEqual(['&', ['visitor_id', '=', 10n], ['state', 'in', ['open', 'done']]]);
  });

  test('Odoo TRUE | partner is TRUE for a logged user without a visitor', () => {
    expect(
      buildParticipationDomain({ isPublicUser: false, hasVisitor: false, partnerId: 3n }),
    ).toEqual([['state', 'in', ['open', 'done']]]);
  });

  test('a visitor with a partner matches either', () => {
    expect(
      buildParticipationDomain({
        isPublicUser: false,
        hasVisitor: true,
        visitorId: 10n,
        visitorPartnerId: 4n,
      }),
    ).toEqual([
      '&',
      '|',
      ['visitor_id', '=', 10n],
      ['partner_id', '=', 4n],
      ['state', 'in', ['open', 'done']],
    ]);
  });

  test('the event scope narrows the registrations', () => {
    expect(
      buildParticipationDomain({
        isPublicUser: true,
        hasVisitor: true,
        visitorId: 10n,
        eventIds: [3n],
      }),
    ).toEqual([
      '&',
      ['visitor_id', '=', 10n],
      '&',
      ['event_id', 'in', [3n]],
      ['state', 'in', ['open', 'done']],
    ]);
  });

  test('the participating flag and its search', () => {
    expect([
      ...computeIsParticipating({ eventIds: [1n, 2n, 3n], participatingEventIds: [3n, 1n] }),
    ]).toEqual([
      [1n, true],
      [2n, false],
      [3n, true],
    ]);
    expect(searchIsParticipating('in', [1n, 3n])).toEqual([['id', 'in', [1n, 3n]]]);
    expect(searchIsParticipating('=', [1n, 3n])).toBeNull();
  });
});

describe('menu computes (:190-213)', () => {
  test('a type change copies the type menu flag', () => {
    const base = { eventTypeId: 2n, originEventTypeId: 1n, websiteMenu: false } as const;
    expect(computeWebsiteMenu({ ...base, eventTypeWebsiteMenu: true })).toBe(true);
    expect(computeWebsiteMenu({ ...base, eventTypeWebsiteMenu: false })).toBe(false);
  });

  test('without a type change the current flag is kept', () => {
    const base = { eventTypeId: 1n, originEventTypeId: 1n, eventTypeWebsiteMenu: false } as const;
    expect(computeWebsiteMenu({ ...base, websiteMenu: true })).toBe(true);
    expect(computeWebsiteMenu({ ...base, websiteMenu: false })).toBe(false);
    expect(
      computeWebsiteMenu({
        eventTypeId: null,
        originEventTypeId: null,
        websiteMenu: true,
        eventTypeWebsiteMenu: false,
      }),
    ).toBe(true);
  });

  test('the community menu is always false here', () => {
    // test_event_menus.py: community_menu is False by default.
    expect(computeCommunityMenu()).toBe(false);
  });

  test('the sub-menu flags follow website_menu', () => {
    expect(computeWebsiteMenuData(true)).toEqual({ introductionMenu: true, registerMenu: true });
    expect(computeWebsiteMenuData(false)).toEqual({
      introductionMenu: false,
      registerMenu: false,
    });
  });
});

describe('computeTimeData (:215-230)', () => {
  const now = dt('2020-07-06T10:00:00Z');
  test('ongoing includes both bounds', () => {
    const ongoing = {
      dateBegin: dt('2020-07-05T07:00:00Z'),
      dateEnd: dt('2020-07-07T13:00:00Z'),
      now,
    };
    expect(computeTimeData(ongoing)).toEqual({
      isOngoing: true,
      isDone: false,
      startToday: false,
      startRemaining: 0,
    });
    expect(computeTimeData({ ...ongoing, dateBegin: now })).toMatchObject({ isOngoing: true });
    expect(computeTimeData({ ...ongoing, dateEnd: now })).toMatchObject({ isOngoing: true });
  });

  test('a future event today counts the remaining minutes', () => {
    expect(
      computeTimeData({
        dateBegin: dt('2020-07-06T11:30:00Z'),
        dateEnd: dt('2020-07-06T12:00:00Z'),
        now,
      }),
    ).toEqual({ isOngoing: false, isDone: false, startToday: true, startRemaining: 90 });
  });

  test('a past event is done', () => {
    expect(
      computeTimeData({
        dateBegin: dt('2020-07-05T07:00:00Z'),
        dateEnd: dt('2020-07-06T09:59:59Z'),
        now,
      }),
    ).toEqual({ isOngoing: false, isDone: true, startToday: false, startRemaining: 0 });
  });
});

describe('website URL values (:106-110, :185-188, :232-241)', () => {
  test('a saved event has an /event path, an unsaved one #', () => {
    expect(computeWebsiteUrl({ id: 3, slug: 'test-3' })).toBe('/event/test-3');
    expect(computeWebsiteUrl({ id: null, slug: 'test' })).toBe('#');
  });

  test('the register URL joins the base', () => {
    expect(
      computeEventRegisterUrl({ baseUrl: 'http://localhost:8069', websiteUrl: '/event/test-1' }),
    ).toBe('http://localhost:8069/event/test-1/register');
  });

  test('the share URL prefers event_url and falls back on the website URL', () => {
    expect(
      computeEventShareUrl({
        eventUrl: 'https://event.example/e',
        baseUrl: 'http://localhost:8069',
        websiteUrl: '/event/test-1',
      }),
    ).toBe('https://event.example/e');
    expect(
      computeEventShareUrl({
        eventUrl: null,
        baseUrl: 'http://localhost:8069',
        websiteUrl: '/event/test-1',
      }),
    ).toBe('http://localhost:8069/event/test-1');
  });
});

describe('checkWebsiteId (:243-250)', () => {
  test('the website must belong to the event company', () => {
    expect(checkWebsiteId({ websiteCompanyId: 1n, eventCompanyId: 2n })).toBe(
      'The website must be from the same company as the event.',
    );
    expect(checkWebsiteId({ websiteCompanyId: 1n, eventCompanyId: 1n })).toBeNull();
    expect(checkWebsiteId({ websiteCompanyId: null, eventCompanyId: 2n })).toBeNull();
  });
});

describe('selectTrackingSubtype (:479-489)', () => {
  test('scheduling wins over publication', () => {
    expect(
      selectTrackingSubtype({
        changedFields: ['publish_on', 'website_published'],
        publishOn: dt('2020-07-06T10:00:00Z'),
        isPublished: true,
      }),
    ).toBe('website_event.mt_event_scheduled');
    expect(
      selectTrackingSubtype({ changedFields: ['publish_on'], publishOn: null, isPublished: true }),
    ).toBe('website_event.mt_event_unscheduled');
  });

  test('publication flags select the published subtypes', () => {
    expect(
      selectTrackingSubtype({
        changedFields: ['website_published'],
        publishOn: null,
        isPublished: true,
      }),
    ).toBe('website_event.mt_event_published');
    expect(
      selectTrackingSubtype({
        changedFields: ['is_published'],
        publishOn: null,
        isPublished: false,
      }),
    ).toBe('website_event.mt_event_unpublished');
  });

  test('other fields fall back on the parent subtype', () => {
    expect(
      selectTrackingSubtype({ changedFields: ['name'], publishOn: null, isPublished: true }),
    ).toBeNull();
  });
});

import { describe, expect, test } from 'bun:test';

import {
  buildExhibitorsSearchDomain,
  buildOtherSponsorsDomain,
  categorizeSponsors,
  collectSearchIds,
  collectSponsorFilterValues,
  compareOtherSponsors,
  compareSponsorsForCategory,
  defaultExhibitorSearches,
  EXHIBITOR_CONNECT_SELECTOR,
  FRONTEND_EXHIBITOR_TYPES,
  getEventSponsorsBaseDomain,
  OTHER_SPONSORS_LIMIT,
  parseLiteralIdList,
  parseWidescreenOption,
  shouldOpenExhibitorConnectDialog,
} from '../frontend';

// Source: odoo-old/addons/website_event_exhibitor/controllers/exhibitor.py
// and static/src/interactions/exhibitor_connect.js (pinned 67611077d3ee).

describe('search defaults (:44-46)', () => {
  test('missing keys are empty strings', () => {
    expect(defaultExhibitorSearches({})).toEqual({ search: '', countries: '', sponsorships: '' });
    expect(defaultExhibitorSearches({ search: 'acme' })).toEqual({
      search: 'acme',
      countries: '',
      sponsorships: '',
    });
  });
});

describe('getEventSponsorsBaseDomain (:17-24)', () => {
  test('exhibitor and online sponsors, published only for non event users', () => {
    expect(getEventSponsorsBaseDomain({ eventId: 5, isEventUser: false })).toEqual([
      ['event_id', '=', 5],
      ['exhibitor_type', 'in', ['exhibitor', 'online']],
      ['is_published', '=', true],
    ]);
    expect(getEventSponsorsBaseDomain({ eventId: 5, isEventUser: true })).toEqual([
      ['event_id', '=', 5],
      ['exhibitor_type', 'in', ['exhibitor', 'online']],
    ]);
    expect(FRONTEND_EXHIBITOR_TYPES).toEqual(['exhibitor', 'online']);
  });
});

describe('buildExhibitorsSearchDomain (:47-71)', () => {
  const base = { eventId: 5, isEventUser: true, search: '', countryIds: [], sponsorshipIds: [] };

  test('the base domain alone', () => {
    expect(buildExhibitorsSearchDomain(base)).toEqual([
      ['event_id', '=', 5],
      ['exhibitor_type', 'in', ['exhibitor', 'online']],
    ]);
  });

  test('search on name or description', () => {
    expect(buildExhibitorsSearchDomain({ ...base, search: 'acme' })).toEqual([
      ['event_id', '=', 5],
      ['exhibitor_type', 'in', ['exhibitor', 'online']],
      '|',
      ['name', 'ilike', 'acme'],
      ['website_description', 'ilike', 'acme'],
    ]);
  });

  test('country and sponsor type filters', () => {
    expect(
      buildExhibitorsSearchDomain({ ...base, countryIds: [1, 2], sponsorshipIds: [3] }),
    ).toEqual([
      ['event_id', '=', 5],
      ['exhibitor_type', 'in', ['exhibitor', 'online']],
      ['partner_id.country_id', 'in', [1, 2]],
      ['sponsor_type_id', 'in', [3]],
    ]);
  });
});

describe('parseLiteralIdList and collectSearchIds (:221-226, :231-236)', () => {
  test('JSON lists and Python-ish tuple/set/list literals', () => {
    expect(parseLiteralIdList('[1, 2]')).toEqual([1, 2]);
    expect(parseLiteralIdList('(3, 4)')).toEqual([3, 4]);
    expect(parseLiteralIdList("{'5', 6}")).toEqual([5, 6]);
  });

  test('an invalid or non-list literal is ignored', () => {
    expect(parseLiteralIdList('')).toEqual([]);
    expect(parseLiteralIdList('1')).toEqual([]);
    expect(parseLiteralIdList('[1, foo]')).toEqual([]);
    expect(parseLiteralIdList('not a literal')).toEqual([]);
  });

  test('form values merge with the literal, without duplicates', () => {
    expect(collectSearchIds(['1', '2'], '[2, 3]')).toEqual([1, 2, 3]);
    expect(collectSearchIds(['bad'], 'nope')).toEqual([]);
  });
});

describe('sponsor ordering and categories (:77, :82-101)', () => {
  test('sponsors sort by sponsor type sequence then sequence', () => {
    const sponsors = [
      { sponsorTypeSequence: 2, sequence: 1 },
      { sponsorTypeSequence: 1, sequence: 9 },
      { sponsorTypeSequence: 1, sequence: 2 },
    ];
    expect(sponsors.toSorted(compareSponsorsForCategory)).toEqual([
      { sponsorTypeSequence: 1, sequence: 2 },
      { sponsorTypeSequence: 1, sequence: 9 },
      { sponsorTypeSequence: 2, sequence: 1 },
    ]);
  });

  test('groups keep first-seen type order and shuffle the whole group', () => {
    const shuffle = (ids: readonly number[]) => [...ids].reverse();
    expect(
      categorizeSponsors(
        [
          { id: 1, sponsorTypeId: 10, isPublished: true },
          { id: 2, sponsorTypeId: 20, isPublished: true },
          { id: 3, sponsorTypeId: 10, isPublished: true },
        ],
        false,
        shuffle,
      ),
    ).toEqual([
      { sponsorshipId: 10, sponsorIds: [3, 1] },
      { sponsorshipId: 20, sponsorIds: [2] },
    ]);
  });

  test('event users get published sponsors first, each half shuffled', () => {
    const shuffle = (ids: readonly number[]) => [...ids].reverse();
    expect(
      categorizeSponsors(
        [
          { id: 1, sponsorTypeId: 10, isPublished: false },
          { id: 2, sponsorTypeId: 10, isPublished: true },
          { id: 3, sponsorTypeId: 10, isPublished: false },
          { id: 4, sponsorTypeId: 10, isPublished: true },
        ],
        true,
        shuffle,
      ),
    ).toEqual([{ sponsorshipId: 10, sponsorIds: [4, 2, 3, 1] }]);
  });

  test('filter values are unique types in order and countries by name', () => {
    expect(
      collectSponsorFilterValues([
        { sponsorTypeId: 2, country: { id: 2, name: 'Vietnam' } },
        { sponsorTypeId: 1, country: { id: 1, name: 'Belgium' } },
        { sponsorTypeId: 2, country: { id: 2, name: 'Vietnam' } },
        { sponsorTypeId: 1, country: null },
      ]),
    ).toEqual({
      sponsorTypeIds: [2, 1],
      countries: [
        { id: 1, name: 'Belgium' },
        { id: 2, name: 'Vietnam' },
      ],
    });
  });
});

describe('detail page values (:140-177)', () => {
  test('the other-sponsors domain excludes the current sponsor', () => {
    expect(
      buildOtherSponsorsDomain(
        [
          ['event_id', '=', 5],
          ['exhibitor_type', 'in', ['exhibitor', 'online']],
        ],
        9,
      ),
    ).toEqual([
      ['event_id', '=', 5],
      ['exhibitor_type', 'in', ['exhibitor', 'online']],
      ['id', '!=', 9],
    ]);
  });

  test('the sort order is published, open, same country, type sequence, random', () => {
    const base = {
      isPublished: true,
      isInOpeningHours: true,
      sameCountryAsCurrent: true,
      sponsorTypeSequence: 1,
      random: 10,
    };
    expect(compareOtherSponsors(base, base)).toBe(0);
    expect(compareOtherSponsors(base, { ...base, isPublished: false })).toBeLessThan(0);
    expect(compareOtherSponsors(base, { ...base, isInOpeningHours: false })).toBeLessThan(0);
    expect(compareOtherSponsors(base, { ...base, sameCountryAsCurrent: false })).toBeLessThan(0);
    expect(compareOtherSponsors(base, { ...base, sponsorTypeSequence: 2 })).toBeLessThan(0);
    expect(compareOtherSponsors(base, { ...base, random: 11 })).toBeGreaterThan(0);
  });

  test('widescreen option parsing (:158-159)', () => {
    expect(parseWidescreenOption(undefined)).toBe(false);
    expect(parseWidescreenOption('0')).toBe(false);
    expect(parseWidescreenOption('1')).toBe(true);
    expect(parseWidescreenOption('false')).toBe(true);
    expect(parseWidescreenOption('')).toBe(false);
    expect(parseWidescreenOption(true)).toBe(true);
  });

  test('the sidebar keeps 30 sponsors', () => {
    expect(OTHER_SPONSORS_LIMIT).toBe(30);
  });
});

describe('exhibitor connect interaction (:8-20)', () => {
  test('the selector', () => {
    expect(EXHIBITOR_CONNECT_SELECTOR).toBe('.o_wesponsor_connect_button');
  });

  test('the dialog opens unless an event manager or both are ongoing', () => {
    const state = { eventIsOngoing: false, sponsorIsOngoing: false, userEventManager: false };
    expect(shouldOpenExhibitorConnectDialog(state)).toBe(true);
    expect(
      shouldOpenExhibitorConnectDialog({ ...state, eventIsOngoing: true, sponsorIsOngoing: true }),
    ).toBe(false);
    expect(
      shouldOpenExhibitorConnectDialog({ ...state, eventIsOngoing: true, sponsorIsOngoing: false }),
    ).toBe(true);
    expect(shouldOpenExhibitorConnectDialog({ ...state, userEventManager: true })).toBe(false);
  });
});

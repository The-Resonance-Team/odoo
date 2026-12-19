import { describe, expect, test } from 'bun:test';

import {
  renderSearchResults,
  resolveSearchTagIds,
  searchBuildDates,
  searchGetDetail,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event/models/event_event.py:544-673
// (pinned 67611077d3ee).
// Odoo tests: test_event_internals.py test_check_search_in_address and
// test_website_event.py test_website_event_search.

const dt = (iso: string): Date => new Date(iso);
const now = dt('2020-07-06T10:00:00Z');

describe('searchBuildDates (:544-579)', () => {
  test('the five date filters in UTC', () => {
    expect(searchBuildDates({ now, timeZone: 'UTC' })).toEqual([
      { key: 'scheduled', label: 'Scheduled Events', domain: [['date_end', '>=', now]] },
      {
        key: 'today',
        label: 'Today',
        domain: [
          ['date_end', '>', now],
          ['date_begin', '<', dt('2020-07-06T23:59:59Z')],
        ],
      },
      {
        key: 'month',
        label: 'This month',
        domain: [
          ['date_end', '>=', now],
          ['date_begin', '<', dt('2020-08-01T00:00:00Z')],
        ],
      },
      { key: 'old', label: 'Past Events', domain: [['date_end', '<', now]] },
      { key: 'all', label: 'All Events', domain: [] },
    ]);
  });

  test('the user timezone moves the end of day and month', () => {
    // Brussels is UTC+2 in July.
    const [, today, month] = searchBuildDates({ now, timeZone: 'Europe/Brussels' });
    expect(today?.domain).toEqual([
      ['date_end', '>', now],
      ['date_begin', '<', dt('2020-07-06T21:59:59Z')],
    ]);
    expect(month?.domain).toEqual([
      ['date_end', '>=', now],
      ['date_begin', '<', dt('2020-07-31T22:00:00Z')],
    ]);
  });
});

describe('resolveSearchTagIds (:592-600)', () => {
  const unslug = (value: string): bigint | null => {
    const id = Number(value.split('-').pop());
    return Number.isFinite(id) && value.includes('-') ? BigInt(id) : null;
  };

  test('slug ids come first', () => {
    expect(resolveSearchTagIds('age-4,activity-5', unslug)).toEqual([4n, 5n]);
  });

  test('falls back on the JSON list', () => {
    expect(resolveSearchTagIds('[4]', () => null)).toEqual([4n]);
    expect(resolveSearchTagIds('[]', () => null)).toEqual([]);
  });

  test('malformed tags keep no filter', () => {
    expect(resolveSearchTagIds('not-a-list', () => null)).toBeNull();
    expect(resolveSearchTagIds('', () => null)).toBeNull();
  });
});

describe('searchGetDetail (:581-666)', () => {
  const searchInAddress = (term: string) => [['id', 'in', term === 'Turlock' ? [7] : []]] as const;

  test('the default domain is the website and visible events', () => {
    const detail = searchGetDetail({
      websiteDomain: [['website_id', '=', 1]],
      now,
      timeZone: 'UTC',
      searchInAddress,
    });
    expect(detail.model).toBe('event.event');
    expect(detail.baseDomain).toEqual([
      ['website_id', '=', 1],
      ['is_visible_on_website', '=', true],
    ]);
    expect(detail.noCountryDomain).toEqual(detail.baseDomain);
    expect(detail.noDateDomain).toEqual(detail.baseDomain);
    expect(detail.dates).toHaveLength(5);
    // date defaults to 'all', whose label becomes the current date.
    expect(detail.currentDate).toBe('All Events');
    expect(detail.icon).toBe('confirmation_number');
    expect(detail.groupName).toBe('Events');
    expect(detail.sequence).toBe(40);
    expect(detail.searchFields).toEqual(['name', 'tag_ids.name', 'subtitle']);
    expect(detail.fetchFields).toEqual(['name', 'website_url', 'date_begin', 'subtitle']);
    expect(detail.mapping).toEqual({
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
      search_item_metadata: { name: 'date_begin', type: 'date' },
      image_url: { name: 'image_url', type: 'html' },
      tags: { name: 'tag_ids', type: 'tags', match: true },
      description: { name: 'subtitle', type: 'text', html: true, match: true },
    });
    expect(detail.searchExtra('Turlock')).toEqual([['id', 'in', [7]]]);
  });

  test('type, tag groups, country and date narrow the domain', () => {
    const detail = searchGetDetail({
      websiteDomain: [['website_id', '=', 1]],
      eventType: '3',
      country: 'online',
      tagIds: [4n, 5n],
      searchTags: [
        { id: 4n, categoryId: 1n },
        { id: 5n, categoryId: 2n },
        { id: 6n, categoryId: 1n },
      ],
      date: 'today',
      now,
      timeZone: 'UTC',
      searchInAddress,
    });
    expect(detail.baseDomain).toEqual([
      ['website_id', '=', 1],
      ['is_visible_on_website', '=', true],
      ['event_type_id', '=', 3],
      ['tag_ids', 'in', [4n, 6n]],
      ['tag_ids', 'in', [5n]],
      ['country_id', '=', false],
      ['date_end', '>', now],
      ['date_begin', '<', dt('2020-07-06T23:59:59Z')],
    ]);
    // No country: the date is kept, the country is dropped.
    expect(detail.noCountryDomain).toEqual([
      ['website_id', '=', 1],
      ['is_visible_on_website', '=', true],
      ['event_type_id', '=', 3],
      ['tag_ids', 'in', [4n, 6n]],
      ['tag_ids', 'in', [5n]],
      ['date_end', '>', now],
      ['date_begin', '<', dt('2020-07-06T23:59:59Z')],
    ]);
    // No date: the country is kept, the date is dropped.
    expect(detail.noDateDomain).toEqual([
      ['website_id', '=', 1],
      ['is_visible_on_website', '=', true],
      ['event_type_id', '=', 3],
      ['tag_ids', 'in', [4n, 6n]],
      ['tag_ids', 'in', [5n]],
      ['country_id', '=', false],
    ]);
    expect(detail.currentDate).toBe('Today');
  });

  test('a country id includes online events only when the view is active', () => {
    const online = searchGetDetail({
      websiteDomain: [],
      country: '5',
      includeOnlineEvents: true,
      now,
      timeZone: 'UTC',
      searchInAddress,
    });
    expect(online.baseDomain).toContainEqual(['country_id', 'in', [5, false]]);
    const offline = searchGetDetail({
      websiteDomain: [],
      country: '5',
      includeOnlineEvents: false,
      now,
      timeZone: 'UTC',
      searchInAddress,
    });
    expect(offline.baseDomain).toContainEqual(['country_id', 'in', [5]]);
  });

  test('the scheduled filter has no current date label', () => {
    expect(
      searchGetDetail({
        websiteDomain: [],
        date: 'scheduled',
        now,
        timeZone: 'UTC',
        searchInAddress,
      }).currentDate,
    ).toBeNull();
  });
});

describe('renderSearchResults (:668-673)', () => {
  test('reads the tags and the image URL', () => {
    expect(
      renderSearchResults([
        { tags: [{ id: 1n, name: 'Music' }], imageUrl: '/web/image/1' },
        { tags: [], imageUrl: null },
      ]),
    ).toEqual([
      { tagIds: [{ id: 1n, name: 'Music' }], imageUrl: '/web/image/1' },
      { tagIds: [], imageUrl: null },
    ]);
  });
});

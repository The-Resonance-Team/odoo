// Ports of Odoo 20 test_link_tracker.py test_search_short_url,
// test_constraint and the create decisions of link_tracker.py, plus the
// recent_links filter.
import { describe, expect, test } from 'bun:test';

import {
  latestCodeRecord,
  LinkTrackerError,
  planRecentLinks,
  planTrackerCreate,
  planUnicityCheck,
  shortUrlSearchCodes,
  titleFromPreview,
  trackerUniqueKey,
} from '../index';
import type { TrackerUnicityValues } from '../index';

describe('_search_short_url (link_tracker.py:55-67; test_search_short_url)', () => {
  const base = 'https://test.odoo.com/r/';

  test('the base URL and /r/ are removed from a string', () => {
    expect(shortUrlSearchCodes(`${base}abc123`, 'https://test.odoo.com')).toBe('abc123');
    expect(shortUrlSearchCodes('abc123', 'https://test.odoo.com')).toBe('abc123');
  });

  test('every string of an ordered set is cleaned, other values are kept', () => {
    expect(shortUrlSearchCodes([`${base}abc`, 42], 'https://test.odoo.com')).toEqual(['abc', 42]);
  });

  test('any other value is not implemented', () => {
    expect(shortUrlSearchCodes(42, 'https://test.odoo.com')).toBeNull();
  });
});

describe('_get_title_from_url (link_tracker.py:148-154)', () => {
  test('the preview og_title wins', () => {
    expect(titleFromPreview('https://odoo.com', { og_title: 'Odoo' })).toBe('Odoo');
  });

  test('without a preview title the URL is the title', () => {
    expect(titleFromPreview('https://odoo.com', null)).toBe('https://odoo.com');
    expect(titleFromPreview('https://odoo.com')).toBe('https://odoo.com');
  });
});

describe('_check_unicity (link_tracker.py:156-194; test_constraint)', () => {
  const row: TrackerUnicityValues = {
    url: 'https://odoo.com',
    campaignId: false,
    mediumId: false,
    sourceId: false,
    utmReference: false,
    label: false,
    campaignName: false,
    mediumName: false,
    sourceName: false,
    utmReferenceLabel: false,
  };

  test('empty label and False label share one key', () => {
    expect(trackerUniqueKey({ ...row, label: '' })).toEqual(trackerUniqueKey(row));
  });

  test('every repeated combination after the first is a duplicate', () => {
    const plan = planUnicityCheck([row, { ...row }, { ...row, label: 'Something' }, { ...row }]);
    expect(plan.duplicates).toHaveLength(2);
    expect(plan.error).toContain(
      'Combinations of Link Tracker values (URL, campaign, medium, source, reference, and label) must be unique.',
    );
    expect(plan.error).toContain("('https://odoo.com', False, False, False, False, '\"\"')");
  });

  test('a different campaign or label is not a duplicate', () => {
    expect(planUnicityCheck([row, { ...row, campaignId: 1 }]).error).toBeNull();
    expect(planUnicityCheck([row, { ...row, label: 'x' }]).error).toBeNull();
  });
});

describe('create (link_tracker.py:196-226; test_create, test_no_loop)', () => {
  test('the URL gets a scheme and a missing title falls back to it', () => {
    expect(planTrackerCreate({ url: 'odoo.com' })).toEqual({
      url: 'http://odoo.com',
      title: 'http://odoo.com',
      campaign_id: false,
      source_id: false,
      medium_id: false,
      utm_reference: false,
    });
  });

  test('an existing title and UTM values are kept', () => {
    const planned = planTrackerCreate({
      url: 'http://test.example.com',
      title: 'Odoo',
      campaign_id: 3,
    });
    expect(planned.url).toBe('http://test.example.com');
    expect(planned.title).toBe('Odoo');
    expect(planned.campaign_id).toBe(3);
    expect(planned.medium_id).toBe(false);
  });

  test('the title resolver is only used without a title', () => {
    const titleFromUrl = (url: string) => `title of ${url}`;
    expect(planTrackerCreate({ url: 'odoo.com' }, { titleFromUrl }).title).toBe(
      'title of http://odoo.com',
    );
    expect(planTrackerCreate({ url: 'odoo.com', title: 'Odoo' }, { titleFromUrl }).title).toBe(
      'Odoo',
    );
  });

  test('a missing URL is a ValueError and ?/# URLs are UserErrors', () => {
    expect(() => planTrackerCreate({})).toThrow(
      'Creating a Link Tracker without URL is not possible',
    );
    for (const url of ['?', '?debug=1', '#', '#model=project.task&id=3603607']) {
      try {
        planTrackerCreate({ url });
        throw new Error('should have raised');
      } catch (error) {
        expect(error).toBeInstanceOf(LinkTrackerError);
        expect((error as LinkTrackerError).code).toBe('loop-url');
        expect((error as LinkTrackerError).message).toContain(
          'is not a valid link, links cannot redirect to the current page.',
        );
      }
    }
  });
});

describe('_compute_code/_inverse_code (link_tracker.py:101-112)', () => {
  test('the newest code record wins', () => {
    expect(
      latestCodeRecord([
        { id: 1, code: 'a' },
        { id: 3, code: 'c' },
        { id: 2, code: 'b' },
      ])?.code,
    ).toBe('c');
    expect(latestCodeRecord([])).toBeNull();
  });
});

describe('recent_links (link_tracker.py:324-333)', () => {
  test('each filter maps to its domain, order and limit', () => {
    expect(planRecentLinks('newest', 5)).toEqual({
      kind: 'search',
      domain: [],
      order: 'create_date DESC, id DESC',
      limit: 5,
    });
    expect(planRecentLinks('most-clicked', 5)).toEqual({
      kind: 'search',
      domain: [['count', '!=', 0]],
      order: 'count DESC, id DESC',
      limit: 5,
    });
    expect(planRecentLinks('recently-used', 5)).toEqual({
      kind: 'search',
      domain: [['count', '!=', 0]],
      order: 'write_date DESC, id DESC',
      limit: 5,
    });
  });

  test('an unknown filter returns the error', () => {
    expect(planRecentLinks('nope', 5)).toEqual({
      kind: 'error',
      message: "This filter doesn't exist.",
    });
  });
});

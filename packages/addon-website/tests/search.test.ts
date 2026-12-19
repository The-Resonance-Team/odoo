import { describe, expect, test } from 'bun:test';

import {
  distance,
  findSearchMatches,
  headerSearchScope,
  isPageSearchCandidate,
  matchesPageSearch,
  pageSearchAccess,
  searchMatchingThreshold,
  searchStrategy,
  similarityScore,
  splitForHighlight,
  websitePageSearchDetail,
  websiteSearchDomain,
} from '../index';

// Odoo 20 sources: addons/website/tools.py, addons/website/models/mixins.py,
// website_page.py and website.py.

describe('distance (tools.py:12-47)', () => {
  test('equal strings have no distance', () => {
    expect(distance('abc', 'abc')).toBe(0);
  });

  test('the edit distance is counted', () => {
    expect(distance('kitten', 'sitting')).toBe(3);
    expect(distance('abc', 'ab')).toBe(1);
  });

  test('a distance over the limit is -1', () => {
    expect(distance('abc', 'abcdefgh')).toBe(-1);
    expect(distance('abc', 'xyz')).toBe(3);
    expect(distance('abc', 'xyz', 2)).toBe(-1);
  });

  test('the empty string is handled', () => {
    expect(distance('', 'abc')).toBe(3);
    expect(distance('', '')).toBe(0);
  });

  test('the result is symmetric', () => {
    expect(distance('kitten', 'sitting')).toBe(distance('sitting', 'kitten'));
  });
});

describe('similarityScore (tools.py:50-68)', () => {
  test('identical strings score 1', () => {
    expect(similarityScore('hello', 'hello')).toBe(1);
  });

  test('a close miss scores lower but positive', () => {
    expect(similarityScore('hello', 'hallo')).toBeCloseTo(0.35, 10);
  });

  test('unrelated strings score negative', () => {
    expect(similarityScore('abc', 'xyz')).toBe(-2);
  });

  test('empty strings are guarded with -1', () => {
    expect(similarityScore('', 'abc')).toBe(-1);
    expect(similarityScore('abc', '')).toBe(-1);
  });
});

describe('splitForHighlight (mixins.py:861-877)', () => {
  test('the matched segment is captured and flagged', () => {
    expect(splitForHighlight('Hello world', 'world')).toEqual({
      parts: ['Hello ', 'world', ''],
      hasHighlight: true,
    });
  });

  test('the match is case-insensitive and every word of the term matches', () => {
    expect(splitForHighlight('a b a', 'a')).toEqual({
      parts: ['', 'a', ' b ', 'a', ''],
      hasHighlight: true,
    });
    expect(splitForHighlight('foo bar', 'bar foo').hasHighlight).toBe(true);
  });

  test('no match returns the text untouched', () => {
    expect(splitForHighlight('Hello', 'xyz')).toEqual({ parts: ['Hello'], hasHighlight: false });
  });

  test('empty text or term is not highlighted', () => {
    expect(splitForHighlight(null, 'x')).toEqual({ parts: [''], hasHighlight: false });
    expect(splitForHighlight('Hello', '')).toEqual({ parts: ['Hello'], hasHighlight: false });
  });
});

describe('search threshold and strategy (mixins.py:879-943)', () => {
  test('the threshold is terms - 1 below 5 terms, terms - 2 after', () => {
    expect(searchMatchingThreshold(3)).toBe(2);
    expect(searchMatchingThreshold(4)).toBe(3);
    expect(searchMatchingThreshold(5)).toBe(3);
    expect(searchMatchingThreshold(6)).toBe(4);
  });

  test('up to two terms every term must match, above that the threshold applies', () => {
    expect(searchStrategy(1)).toEqual({ kind: 'all-terms' });
    expect(searchStrategy(2)).toEqual({ kind: 'all-terms' });
    expect(searchStrategy(3)).toEqual({ kind: 'threshold', threshold: 2 });
    expect(searchStrategy(6)).toEqual({ kind: 'threshold', threshold: 4 });
  });
});

describe('page search filtering (website_page.py:311-357)', () => {
  test('the words are matched case-insensitively elsewhere', () => {
    expect(findSearchMatches('Hello world hello', 'hello')).toEqual(['Hello', 'hello']);
    expect(findSearchMatches('Hello', '')).toEqual([]);
  });

  test('the search looks in the name, URL and plain text', () => {
    const page = { name: 'About', url: '/about-us', plainText: 'Who we are', search: 'we' };
    expect(matchesPageSearch(page)).toBe(true);
    expect(matchesPageSearch({ ...page, search: 'missing' })).toBe(false);
  });

  test('an unpublished page must be readable', () => {
    expect(
      isPageSearchCandidate({ websitePublished: true, canReadPage: false, canReadView: false }),
    ).toBe(true);
    expect(
      isPageSearchCandidate({ websitePublished: false, canReadPage: true, canReadView: true }),
    ).toBe(true);
    expect(
      isPageSearchCandidate({ websitePublished: false, canReadPage: true, canReadView: false }),
    ).toBe(false);
  });

  test('non-designers get the reinforced domain, public users exclude connected pages', () => {
    expect(
      pageSearchAccess({
        websiteIds: [1],
        isDesigner: true,
        isPublicUser: false,
        userGroupIds: [5],
      }),
    ).toEqual({
      websiteIds: [1],
      onlyPublishedIndexed: false,
      excludedVisibilities: [],
      groupIds: [],
    });
    expect(
      pageSearchAccess({
        websiteIds: [1],
        isDesigner: false,
        isPublicUser: false,
        userGroupIds: [5],
      }),
    ).toEqual({
      websiteIds: [1],
      onlyPublishedIndexed: true,
      excludedVisibilities: ['password'],
      groupIds: [5],
    });
    expect(
      pageSearchAccess({
        websiteIds: [1],
        isDesigner: false,
        isPublicUser: true,
        userGroupIds: [],
      }),
    ).toEqual({
      websiteIds: [1],
      onlyPublishedIndexed: true,
      excludedVisibilities: ['password', 'connected'],
      groupIds: [],
    });
  });
});

describe('website.page search detail (website_page.py:273-310)', () => {
  test('the mapping and fetch fields', () => {
    expect(websitePageSearchDetail()).toEqual({
      model: 'website.page',
      searchFields: ['name', 'url', 'arch_db'],
      fetchFields: ['id', 'name', 'url', 'arch'],
      mapping: {
        name: { name: 'name', type: 'text', match: true },
        website_url: { name: 'url', type: 'text', truncate: false },
        description: { name: 'arch', type: 'text', html: true, match: true },
      },
      icon: 'description',
      groupName: 'Pages',
      sequence: 10,
      requiresSudo: true,
    });
  });
});

describe('header search scope (website.py:2212-2271)', () => {
  test('the scope is selected by type', () => {
    expect(
      headerSearchScope({
        searchType: 'all',
        orderBy: 'name asc',
        limit: 30,
        availableTypes: ['all', 'pages'],
      }),
    ).toEqual({ type: 'all', orderBy: 'name asc', limit: 30 });
    expect(
      headerSearchScope({
        searchType: 'unknown',
        orderBy: 'name asc',
        limit: 30,
        availableTypes: ['all', 'pages'],
      }),
    ).toBeNull();
  });

  test('a website search domain covers the generic records and the website', () => {
    expect(websiteSearchDomain([1, 2])).toEqual(['website_id', 'in', [false, 1, 2]]);
  });
});

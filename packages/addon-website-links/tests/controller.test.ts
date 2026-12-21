import { describe, expect, test } from 'bun:test';

import {
  decideShortenUrl,
  decideStatisticsPage,
  planAddCode,
  shortenUrlPageValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_links/controller/main.py:8-46.

describe('decideShortenUrl (controller/main.py:10-13)', () => {
  test('a missing url answers empty_url', () => {
    expect(decideShortenUrl({})).toEqual({ kind: 'error', error: 'empty_url' });
  });

  test('an empty url answers empty_url', () => {
    expect(decideShortenUrl({ url: '' })).toEqual({ kind: 'error', error: 'empty_url' });
  });

  test('any other url is handed to search_or_create', () => {
    const post = { url: 'https://www.odoo.com', label: 'campaign' };
    expect(decideShortenUrl(post)).toEqual({ kind: 'search-or-create', values: post });
  });

  test('null is not the empty string in Python either', () => {
    expect(decideShortenUrl({ url: null })).toEqual({
      kind: 'search-or-create',
      values: { url: null },
    });
  });
});

describe('shortenUrlPageValues (controller/main.py:16-21)', () => {
  test('adds the access flags before the request parameters', () => {
    expect(
      shortenUrlPageValues({
        canCreateLinkTracker: true,
        canCreateLinkTrackerCode: false,
        params: { u: 'https://www.odoo.com' },
      }),
    ).toEqual({
      can_create_link_tracker: true,
      can_create_link_tracker_code: false,
      u: 'https://www.odoo.com',
    });
  });

  test('a parameter with the same key wins, like **post', () => {
    expect(
      shortenUrlPageValues({
        canCreateLinkTracker: true,
        canCreateLinkTrackerCode: true,
        params: { can_create_link_tracker: false },
      }),
    ).toEqual({
      can_create_link_tracker: false,
      can_create_link_tracker_code: true,
    });
  });
});

describe('planAddCode (controller/main.py:24-30)', () => {
  test('an existing code on the link is returned instead of created', () => {
    expect(planAddCode({ newCode: 'abc', linkId: 7, linkCodes: ['old', 'abc'] })).toEqual({
      kind: 'existing',
      code: 'abc',
    });
  });

  test('a new code is created on the resolved link', () => {
    expect(planAddCode({ newCode: 'abc', linkId: 7, linkCodes: ['old'] })).toEqual({
      kind: 'create',
      values: { code: 'abc', link_id: 7 },
    });
  });

  test('an unresolved init code keeps the false link id', () => {
    expect(planAddCode({ newCode: 'abc', linkId: false, linkCodes: [] })).toEqual({
      kind: 'create',
      values: { code: 'abc', link_id: false },
    });
  });
});

describe('decideStatisticsPage (controller/main.py:37-46)', () => {
  test('no code redirects to / with status 301', () => {
    expect(
      decideStatisticsPage({
        codeFound: false,
        canCreateLinkTrackerCode: true,
        linkValues: {},
      }),
    ).toEqual({ kind: 'redirect', location: '/', status: 301 });
  });

  test('a found code renders the graphs template with its values', () => {
    expect(
      decideStatisticsPage({
        codeFound: true,
        canCreateLinkTrackerCode: true,
        linkValues: { id: 3, title: 'Odoo', code: 'abc' },
      }),
    ).toEqual({
      kind: 'render',
      template: 'website_links.graphs',
      values: {
        can_create_link_tracker_code: true,
        id: 3,
        title: 'Odoo',
        code: 'abc',
      },
    });
  });

  test('link values win over the access flag on collision', () => {
    expect(
      decideStatisticsPage({
        codeFound: true,
        canCreateLinkTrackerCode: true,
        linkValues: { can_create_link_tracker_code: false },
      }),
    ).toEqual({
      kind: 'render',
      template: 'website_links.graphs',
      values: { can_create_link_tracker_code: false },
    });
  });
});

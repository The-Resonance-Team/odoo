import { describe, expect, test } from 'bun:test';

import { extendPortalMessageFetchDomain } from '../index';

// Odoo 20 source: odoo-old/addons/portal_rating/controllers/thread.py:9-16.
// portal_rating ships no Python tests for this hook; expected values are
// transcribed from the source.

describe('extendPortalMessageFetchDomain (thread.py:11-16)', () => {
  test('adds the rating_value leaf when a value is present', () => {
    expect(extendPortalMessageFetchDomain([], 4)).toEqual([['rating_value', '=', 4]]);
  });

  test('AND-composes with a non-empty base domain', () => {
    expect(extendPortalMessageFetchDomain([['model', '=', 'x']], '3')).toEqual([
      '&',
      ['model', '=', 'x'],
      ['rating_value', '=', 3],
    ]);
  });

  test('keeps 0 as a valid rating value (is not False)', () => {
    expect(extendPortalMessageFetchDomain([], 0)).toEqual([['rating_value', '=', 0]]);
  });

  test('returns a copy of the domain when rating_value is the missing sentinel', () => {
    const base = [['model', '=', 'x']] as const;
    expect(extendPortalMessageFetchDomain(base, false)).toEqual([['model', '=', 'x']]);
    expect(extendPortalMessageFetchDomain(base, undefined)).toEqual([['model', '=', 'x']]);
    expect(extendPortalMessageFetchDomain(base, null)).toEqual([['model', '=', 'x']]);
    // does not mutate the input
    expect(base).toEqual([['model', '=', 'x']]);
  });
});

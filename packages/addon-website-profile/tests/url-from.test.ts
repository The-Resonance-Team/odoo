import { describe, expect, test } from 'bun:test';

import { prepareUrlFromInfo } from '../index';

// Mirrors odoo-old/addons/website_profile/tests/test_website_profile.py
// test_prepare_url_from_info (lines 15-41) with its expected values, plus the
// boundary cases the prefix test implies (main.py:100-112).

const baseUrl = 'http://localhost:8069';
const currentUrl = `${baseUrl}/profile/user/1`;
const noUrlFrom = { urlFrom: null, urlFromLabel: null };

describe('prepareUrlFromInfo (_prepare_url_from_info, main.py:100-112)', () => {
  const odooCases: readonly (readonly [
    string | null,
    { urlFrom: string | null; urlFromLabel: string | null },
  ])[] = [
    ['/forum?p=1#f=2', { urlFrom: `${baseUrl}/forum?p=1#f=2`, urlFromLabel: 'Forum' }],
    ['/forum/test?p=1#f=2', { urlFrom: `${baseUrl}/forum/test?p=1#f=2`, urlFromLabel: 'Forum' }],
    ['/slides?p=1#f=2', { urlFrom: `${baseUrl}/slides?p=1#f=2`, urlFromLabel: 'All Courses' }],
    ['/profile', noUrlFrom],
    [null, noUrlFrom],
  ];

  for (const [referer, expected] of odooCases) {
    test(`same domain referer ${referer}`, () => {
      expect(
        prepareUrlFromInfo({ referer: referer ? `${baseUrl}${referer}` : null, currentUrl }),
      ).toEqual(expected);
    });

    test(`other domain referer ${referer}`, () => {
      expect(
        prepareUrlFromInfo({
          referer: referer ? `https://other-domain.com${referer}` : null,
          currentUrl,
        }),
      ).toEqual(noUrlFrom);
    });
  }

  test('the path must be the prefix itself or below it', () => {
    expect(prepareUrlFromInfo({ referer: `${baseUrl}/forum`, currentUrl })).toEqual({
      urlFrom: `${baseUrl}/forum`,
      urlFromLabel: 'Forum',
    });
    expect(prepareUrlFromInfo({ referer: `${baseUrl}/slides/`, currentUrl })).toEqual({
      urlFrom: `${baseUrl}/slides/`,
      urlFromLabel: 'All Courses',
    });
    expect(prepareUrlFromInfo({ referer: `${baseUrl}/forumx`, currentUrl })).toEqual(noUrlFrom);
    expect(prepareUrlFromInfo({ referer: `${baseUrl}/slideshow`, currentUrl })).toEqual(noUrlFrom);
  });

  test('a relative referer has no netloc and does not match', () => {
    expect(prepareUrlFromInfo({ referer: '/forum?p=1', currentUrl })).toEqual(noUrlFrom);
  });

  test('the referer is returned verbatim, and labels can be translated', () => {
    const referer = `${baseUrl}/forum/test?p=1#f=2`;
    expect(prepareUrlFromInfo({ referer, currentUrl, forumLabel: 'Forum traduit' })).toEqual({
      urlFrom: referer,
      urlFromLabel: 'Forum traduit',
    });
  });
});

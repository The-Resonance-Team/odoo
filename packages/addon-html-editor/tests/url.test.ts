import { describe, expect, test } from 'bun:test';

import { checkURL, isAbsoluteURLInCurrentDomain, isImageUrl } from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/url.js
// (commit 67611077d3ee).

describe('checkURL', () => {
  test('rebuilds a known hostname with https and its path', () => {
    expect(checkURL('https://www.google.com/path?q=1', ['www.google.com'])).toBe(
      'https://www.google.com/path',
    );
  });

  test('rejects other hostnames, invalid urls and empty values', () => {
    expect(checkURL('https://other.com/a', ['www.google.com'])).toBe(false);
    expect(checkURL('not a url', ['www.google.com'])).toBe(false);
    expect(checkURL('', ['www.google.com'])).toBe(false);
  });
});

describe('isImageUrl', () => {
  test('checks the file extension, case-insensitively', () => {
    expect(isImageUrl('a.PNG')).toBe(true);
    expect(isImageUrl('https://x/a.webp')).toBe(true);
    expect(isImageUrl('a.txt')).toBe(false);
  });
});

describe('isAbsoluteURLInCurrentDomain', () => {
  const origin = 'https://example.com';

  test('true for the current origin', () => {
    expect(isAbsoluteURLInCurrentDomain('https://example.com/a', origin)).toBe(true);
  });

  test('false for relative urls', () => {
    expect(isAbsoluteURLInCurrentDomain('/a', origin)).toBe(false);
  });

  test('false for another origin', () => {
    expect(isAbsoluteURLInCurrentDomain('https://other.com/a', origin)).toBe(false);
  });

  test('true for an Odoo instance domain matched by the caller regex', () => {
    expect(
      isAbsoluteURLInCurrentDomain(
        'https://sub.odoo.com/a',
        origin,
        /^https?:\/\/sub\.odoo\.com(\/.*)?$/,
      ),
    ).toBe(true);
  });
});

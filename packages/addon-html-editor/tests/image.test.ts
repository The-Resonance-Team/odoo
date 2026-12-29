import { describe, expect, test } from 'bun:test';

import {
  backgroundImageCssToParts,
  backgroundImagePartsToCss,
  getBgImageURLFromURL,
  SUPPORTED_MIMETYPES,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/src/utils/image.js
// (commit 67611077d3ee).

describe('background image parts', () => {
  test('extracts a url', () => {
    expect(backgroundImageCssToParts('url("x.png")')).toEqual({ url: 'url("x.png")' });
  });

  test('extracts url and gradient', () => {
    expect(backgroundImageCssToParts('url("x.png"), linear-gradient(red, blue)')).toEqual({
      url: 'url("x.png")',
      gradient: 'linear-gradient(red, blue)',
    });
  });

  test('extracts a gradient alone', () => {
    expect(backgroundImageCssToParts('linear-gradient(red, blue)')).toEqual({
      gradient: 'linear-gradient(red, blue)',
    });
  });

  test('an empty value has no parts', () => {
    expect(backgroundImageCssToParts('')).toEqual({});
  });

  test('combines the parts back', () => {
    expect(
      backgroundImagePartsToCss({ url: 'url("x.png")', gradient: 'linear-gradient(red, blue)' }),
    ).toBe('url("x.png"), linear-gradient(red, blue)');
    expect(backgroundImagePartsToCss({})).toBe('');
  });
});

describe('getBgImageURLFromURL', () => {
  const origin = 'https://example.com';

  test('makes same-origin urls relative', () => {
    expect(getBgImageURLFromURL('url("https://example.com/a.png")', origin)).toBe('/a.png');
    expect(getBgImageURLFromURL('url("a.png")', origin)).toBe('/a.png');
  });

  test('keeps other origins as written', () => {
    expect(getBgImageURLFromURL('url("https://other.com/a.png")', origin)).toBe(
      'https://other.com/a.png',
    );
  });

  test('an unparsable value is empty', () => {
    expect(getBgImageURLFromURL('not-a-url', origin)).toBe('');
  });
});

describe('supported mimetypes', () => {
  test('lists the browser image mimetypes', () => {
    expect(SUPPORTED_MIMETYPES).toContain('image/webp');
    expect(SUPPORTED_MIMETYPES).toContain('image/svg+xml');
  });
});

import { describe, expect, test } from 'bun:test';

import {
  cleanZWChars,
  deduceLinkUrl,
  deduceURLfromText,
  EMAIL_REGEX,
  normalizeLinkUrlInput,
} from '../client';

// Ported from odoo-old/addons/html_editor/static/src/main/link/utils.js
// (commit 67611077d3ee).

describe('cleanZWChars', () => {
  test('removes zero width and BOM characters', () => {
    expect(cleanZWChars('a\u200Bb\uFEFFc')).toBe('abc');
  });
});

describe('EMAIL_REGEX', () => {
  test('matches emails with or without mailto', () => {
    expect('a@b.com').toMatch(EMAIL_REGEX);
    expect('mailto:a@b.com').toMatch(EMAIL_REGEX);
    expect('not-an-email').not.toMatch(EMAIL_REGEX);
  });
});

describe('deduceURLfromText', () => {
  test('adds https to a bare url', () => {
    expect(deduceURLfromText('google.com')).toBe('https://google.com');
    expect(deduceURLfromText('www.google.com')).toBe('https://www.google.com');
  });

  test('keeps an explicit protocol', () => {
    expect(deduceURLfromText('http://google.com')).toBe('http://google.com');
    expect(deduceURLfromText('https://google.com')).toBe('https://google.com');
  });

  test('does not switch an existing http link to https', () => {
    expect(deduceURLfromText('google.com', 'http://other.com')).toBe('http://google.com');
    expect(deduceURLfromText('google.com', 'https://other.com')).toBe('https://google.com');
  });

  test('completes emails with mailto', () => {
    expect(deduceURLfromText('a@b.com')).toBe('mailto:a@b.com');
    expect(deduceURLfromText('mailto:a@b.com')).toBe('mailto:a@b.com');
  });

  test('completes phone numbers with tel', () => {
    expect(deduceURLfromText('+32 470 12 34 56')).toBe('tel:+32470123456');
    expect(deduceURLfromText('tel:+32 (0)2 123 45 67')).toBe('tel:+32(0)21234567');
  });

  test('returns null for plain text', () => {
    expect(deduceURLfromText('hello world')).toBeNull();
  });
});

describe('deduceLinkUrl', () => {
  test('keeps explicit schemes as-is', () => {
    expect(deduceLinkUrl('https://x.com')).toBe('https://x.com');
    expect(deduceLinkUrl('mailto:a@b.com')).toBe('mailto:a@b.com');
    expect(deduceLinkUrl('tel:123')).toBe('tel:123');
  });

  test('deduces other values and returns an empty string when unknown', () => {
    expect(deduceLinkUrl('google.com')).toBe('https://google.com');
    expect(deduceLinkUrl('hello world')).toBe('');
  });
});

describe('normalizeLinkUrlInput', () => {
  test('completes a bare url', () => {
    expect(normalizeLinkUrlInput('google.com')).toBe('https://google.com');
  });

  test('keeps relative urls, anchors and dynamic expressions', () => {
    expect(normalizeLinkUrlInput('/relative')).toBe('/relative');
    expect(normalizeLinkUrlInput('#anchor')).toBe('#anchor');
    expect(normalizeLinkUrlInput('${expr}')).toBe('${expr}');
  });

  test('drops an invalid http url', () => {
    expect(normalizeLinkUrlInput('http://')).toBe('');
  });
});

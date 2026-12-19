import { describe, expect, test } from 'bun:test';

import { contentDisposition } from '../index';

// Odoo 20 source: odoo/http/stream.py:38-52 content_disposition.

describe('contentDisposition', () => {
  test('formats an attachment header with a quoted UTF-8 file name', () => {
    // :52 "{type}; filename*=UTF-8''{url_quote(filename, safe='', unsafe=...)}"
    expect(contentDisposition('test file.txt')).toBe(
      "attachment; filename*=UTF-8''test%20file.txt",
    );
  });

  test('encodes non-ASCII names as UTF-8 percent escapes', () => {
    expect(contentDisposition('é.txt')).toBe("attachment; filename*=UTF-8''%C3%A9.txt");
  });

  test('encodes the characters Werkzeug marks unsafe, including the slash', () => {
    // safe='' means even '/' is encoded
    expect(contentDisposition('a+b&c=d/e?f#g')).toBe(
      "attachment; filename*=UTF-8''a%2Bb%26c%3Dd%2Fe%3Ff%23g",
    );
    expect(contentDisposition("it's (1).txt")).toBe(
      "attachment; filename*=UTF-8''it%27s%20%281%29.txt",
    );
  });

  test('supports inline and rejects an unknown type', () => {
    // :50-51 ValueError
    expect(contentDisposition('a.txt', 'inline')).toBe("inline; filename*=UTF-8''a.txt");
    expect(() => contentDisposition('a.txt', 'other' as 'inline')).toThrow(
      "Invalid disposition_type: 'other'",
    );
  });
});

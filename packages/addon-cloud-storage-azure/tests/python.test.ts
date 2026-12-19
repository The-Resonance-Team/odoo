import { describe, expect, test } from 'bun:test';

import {
  formatPythonDatetimeUtc,
  formatUtcDatetime,
  parseUtcDatetime,
  pythonQuote,
  pythonUnquote,
} from '../index';

// Odoo 20 sources: addons/cloud_storage_azure/models/ir_attachment.py:5,76,83,
// addons/cloud_storage_azure/utils/cloud_storage_azure_utils.py:13,30-31,171,
// odoo/http/stream.py:52. Expected values come from urllib.parse and datetime.

describe('pythonQuote', () => {
  test('keeps slashes by default like urllib.parse.quote', () => {
    // ir_attachment.py:83
    expect(pythonQuote('1/uuid/test file.txt')).toBe('1/uuid/test%20file.txt');
    expect(pythonQuote('a+b&c=d/e?f#g')).toBe('a%2Bb%26c%3Dd/e%3Ff%23g');
  });

  test('always keeps letters, digits and _.~-', () => {
    expect(pythonQuote('AZaz09_.~-')).toBe('AZaz09_.~-');
  });

  test('an empty safe set also encodes the slash', () => {
    // odoo/http/stream.py:52 passes safe=''
    expect(pythonQuote('1/uuid/test file.txt', '')).toBe('1%2Fuuid%2Ftest%20file.txt');
  });

  test('encodes non-ASCII characters as UTF-8 bytes', () => {
    expect(pythonQuote('é')).toBe('%C3%A9');
    expect(pythonQuote('日')).toBe('%E6%97%A5');
  });
});

describe('pythonUnquote', () => {
  test('decodes percent escapes and keeps slashes', () => {
    // ir_attachment.py:76
    expect(pythonUnquote('1/uuid/test%20file.txt')).toBe('1/uuid/test file.txt');
    expect(pythonUnquote('%C3%A9')).toBe('é');
  });

  test('does not treat plus as a space', () => {
    expect(pythonUnquote('a+b')).toBe('a+b');
  });

  test('keeps malformed escapes verbatim', () => {
    expect(pythonUnquote('%zz')).toBe('%zz');
    expect(pythonUnquote('a%20b%zz')).toBe('a b%zz');
  });

  test('replaces invalid UTF-8 like errors="replace"', () => {
    expect(pythonUnquote('%FF')).toBe('\uFFFD');
  });
});

describe('datetime formatting', () => {
  test('formats the Azure timestamp second precision in UTC', () => {
    // utils:30-31 strftime('%Y-%m-%dT%H:%M:%SZ')
    expect(formatUtcDatetime(new Date('2026-01-01T00:00:00Z'))).toBe('2026-01-01T00:00:00Z');
  });

  test('formats the setup blob name like str(datetime)', () => {
    // res_config_settings.py:67
    expect(formatPythonDatetimeUtc(new Date('2026-01-01T00:00:00.123Z'))).toBe(
      '2026-01-01 00:00:00.123000+00:00',
    );
  });

  test('parses the cached signed expiry', () => {
    // ir_attachment.py:40
    expect(parseUtcDatetime('2026-01-08T00:00:00Z')?.toISOString()).toBe(
      '2026-01-08T00:00:00.000Z',
    );
  });

  test('an unparsable expiry is null instead of a ValueError', () => {
    expect(parseUtcDatetime('not a date')).toBeNull();
    expect(parseUtcDatetime('2026-01-08 00:00:00')).toBeNull();
  });
});

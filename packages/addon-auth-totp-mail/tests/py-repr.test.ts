import { describe, expect, test } from 'bun:test';

import { pyStrRepr, pythonCapitalize } from '../index';

// Python semantics the auth_totp_mail ports rely on. Expected values were
// produced by CPython 3: repr(str) and str.capitalize().

describe('pyStrRepr', () => {
  test('quotes with single quotes by default', () => {
    expect(pyStrRepr('admin')).toBe("'admin'");
    expect(pyStrRepr('he said "hi"')).toBe('\'he said "hi"\'');
  });

  test('switches to double quotes for a single quote', () => {
    expect(pyStrRepr("O'Reilly")).toBe('"O\'Reilly"');
  });

  test('escapes a backslash, a newline, a tab and control characters', () => {
    expect(pyStrRepr('a\\b')).toBe("'a\\\\b'");
    expect(pyStrRepr('a\nb')).toBe("'a\\nb'");
    expect(pyStrRepr('a\tb')).toBe("'a\\tb'");
    expect(pyStrRepr('\u0001')).toBe("'\\x01'");
  });

  test('keeps printable non-ASCII characters', () => {
    expect(pyStrRepr('caf\u00e9')).toBe("'caf\u00e9'");
  });

  test('escapes the quote it chose', () => {
    expect(pyStrRepr('both \' and "')).toBe("'both \\' and \"'");
  });
});

describe('pythonCapitalize', () => {
  test('uppers the first character and lowers the rest', () => {
    expect(pythonCapitalize('mac os')).toBe('Mac os');
    expect(pythonCapitalize('CHROME')).toBe('Chrome');
  });

  test('keeps the empty string', () => {
    expect(pythonCapitalize('')).toBe('');
  });
});

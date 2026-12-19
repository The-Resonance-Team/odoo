import { describe, expect, test } from 'bun:test';

import {
  pythonJsonDumps,
  pythonJsonString,
  pythonReprString,
  pythonStr,
  pythonTuple,
} from '../index';

// Sources: google_gmail_mixin.py:61-65 (json.dumps) and :272-276
// (repr((scope, message))). Values checked against CPython 3.

describe('pythonStr', () => {
  test('matches Python str() for scalars', () => {
    expect(pythonStr('x')).toBe('x');
    expect(pythonStr(42)).toBe('42');
    expect(pythonStr(true)).toBe('True');
    expect(pythonStr(false)).toBe('False');
    expect(pythonStr(null)).toBe('None');
  });
});

describe('pythonJsonDumps', () => {
  test('uses Python default separators and insertion order', () => {
    expect(pythonJsonDumps({ model: 'ir.mail_server', id: 42, csrf_token: 'abc123' })).toBe(
      '{"model": "ir.mail_server", "id": 42, "csrf_token": "abc123"}',
    );
  });

  test('serializes false and null', () => {
    expect(pythonJsonDumps({ id: false, csrf_token: false })).toBe(
      '{"id": false, "csrf_token": false}',
    );
    expect(pythonJsonDumps(null)).toBe('null');
  });

  test('escapes like ensure_ascii', () => {
    expect(pythonJsonString('é')).toBe('"\\u00e9"');
    expect(pythonJsonString('a"b')).toBe('"a\\"b"');
  });
});

describe('pythonRepr', () => {
  test('reproduces repr of the CSRF message tuple', () => {
    expect(pythonTuple(['google_gmail_oauth', ['ir.mail_server', 42]])).toBe(
      "('google_gmail_oauth', ('ir.mail_server', 42))",
    );
  });

  test('uses the Python quote preference and the one-element comma', () => {
    expect(pythonReprString("it's")).toBe('"it\'s"');
    expect(pythonReprString('a\nb')).toBe("'a\\nb'");
    expect(pythonTuple([1])).toBe('(1,)');
    expect(pythonTuple([])).toBe('()');
  });
});

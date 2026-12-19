import { describe, expect, test } from 'bun:test';
import { isPythonTruthy, pythonRepr, pythonStr, pythonTupleRepr } from '@odoo/addon-website-form';

// Expected values follow Python semantics; repr vectors were checked against
// Python 3.13's repr() output.
describe('isPythonTruthy', () => {
  test('follows Python truthiness for form values', () => {
    expect(isPythonTruthy('')).toBe(false);
    expect(isPythonTruthy('0')).toBe(true);
    expect(isPythonTruthy('false')).toBe(true);
    expect(isPythonTruthy(0)).toBe(false);
    expect(isPythonTruthy(Number.NaN)).toBe(true);
    expect(isPythonTruthy([])).toBe(false);
    expect(isPythonTruthy([1])).toBe(true);
    expect(isPythonTruthy({})).toBe(false);
    expect(isPythonTruthy({ a: 1 })).toBe(true);
    expect(isPythonTruthy(null)).toBe(false);
    expect(isPythonTruthy(undefined)).toBe(false);
    expect(isPythonTruthy(true)).toBe(true);
  });
});

describe('pythonStr', () => {
  test('spells Python scalars', () => {
    expect(pythonStr(null)).toBe('None');
    expect(pythonStr(undefined)).toBe('None');
    expect(pythonStr(true)).toBe('True');
    expect(pythonStr(false)).toBe('False');
    expect(pythonStr(3)).toBe('3');
    expect(pythonStr('text')).toBe('text');
  });

  test('uses repr for sequences like Python str(list)', () => {
    expect(pythonStr(['a', 'b'])).toBe("['a', 'b']");
  });
});

describe('pythonRepr', () => {
  test('quotes strings like Python', () => {
    expect(pythonRepr('abc')).toBe("'abc'");
    expect(pythonRepr("it's")).toBe('"it\'s"');
    expect(pythonRepr('a"b')).toBe("'a\"b'");
    expect(pythonRepr('a\'"b')).toBe("'a\\'\"b'");
  });

  test('escapes backslashes and control characters', () => {
    expect(pythonRepr('a\\b\nc')).toBe("'a\\\\b\\nc'");
    expect(pythonRepr('\t')).toBe("'\\t'");
    expect(pythonRepr('\u0001')).toBe("'\\x01'");
  });

  test('spells scalars and lists', () => {
    expect(pythonRepr(null)).toBe('None');
    expect(pythonRepr(true)).toBe('True');
    expect(pythonRepr(1.5)).toBe('1.5');
    expect(pythonRepr(['a', 1])).toBe("['a', 1]");
  });
});

describe('pythonTupleRepr', () => {
  test('adds the one-element trailing comma', () => {
    expect(pythonTupleRepr([])).toBe('()');
    expect(pythonTupleRepr(['a'])).toBe("('a',)");
    expect(pythonTupleRepr(['a', 'b'])).toBe("('a', 'b')");
  });
});

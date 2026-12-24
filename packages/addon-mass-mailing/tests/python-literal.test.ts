import { describe, expect, test } from 'bun:test';

import { parsePythonLiteral, PythonLiteralError, pythonRepr, pythonTupleRepr } from '../index';

describe('parsePythonLiteral', () => {
  test('parses the domain shapes stored by mass_mailing', () => {
    expect(parsePythonLiteral('[]')).toEqual([]);
    expect(parsePythonLiteral("[('email', 'ilike', 'x')]")).toEqual([['email', 'ilike', 'x']]);
    expect(parsePythonLiteral("[('id', 'in', [1, 2])]")).toEqual([['id', 'in', [1, 2]]]);
    expect(parsePythonLiteral('(1, 2.5, True, False, None)')).toEqual([1, 2.5, true, false, null]);
  });

  test('parses quotes and escapes like Python', () => {
    expect(parsePythonLiteral('"a\\\'b"')).toBe("a'b");
    expect(parsePythonLiteral("'a\\nb'")).toBe('a\nb');
    expect(parsePythonLiteral("('a',)")).toEqual(['a']);
  });

  test('rejects non-literals', () => {
    expect(() => parsePythonLiteral('foo(1)')).toThrow(PythonLiteralError);
    expect(() => parsePythonLiteral("{'a': 1}")).toThrow(PythonLiteralError);
    expect(() => parsePythonLiteral("[('a', '=', 1)")).toThrow(PythonLiteralError);
    expect(() => parsePythonLiteral('')).toThrow(PythonLiteralError);
  });
});

describe('Python reprs', () => {
  test('string repr uses single quotes and escapes', () => {
    expect(pythonRepr("a'b")).toBe("'a\\'b'");
    expect(pythonRepr('a\nb')).toBe("'a\\nb'");
    expect(pythonRepr('plain')).toBe("'plain'");
  });

  test('tuple repr keeps the one-tuple comma', () => {
    expect(pythonTupleRepr(['db', 1, 2, 'a@b.c'])).toBe("('db', 1, 2, 'a@b.c')");
    expect(pythonTupleRepr([1])).toBe('(1,)');
    expect(pythonTupleRepr([])).toBe('()');
  });

  test('value repr', () => {
    expect(pythonRepr(null)).toBe('None');
    expect(pythonRepr(true)).toBe('True');
    expect(pythonRepr(false)).toBe('False');
    expect(pythonRepr([1, 'a'])).toBe("[1, 'a']");
  });
});

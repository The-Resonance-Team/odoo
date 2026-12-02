// Python `repr` of floats, str and bytes, as `ast.unparse` writes constants. Expected strings are
// CPython 3.12's output.
import { describe, expect, test } from 'bun:test';

import { pyBytesRepr, pyFloatRepr, pyImagRepr, pyStrRepr } from '../formula';

const FLOATS: [number, string][] = [
  [0.1, '0.1'],
  [1e22, '1e+22'],
  [1e16, '1e+16'],
  [1e15, '1000000000000000.0'],
  [1e-5, '1e-05'],
  [0.0001, '0.0001'],
  [0.00001234, '1.234e-05'],
  [123456789.12345679, '123456789.12345679'],
  [5e-324, '5e-324'],
  [Number.MAX_VALUE, '1.7976931348623157e+308'],
  [-1.5, '-1.5'],
  [100, '100.0'],
  [1e100, '1e+100'],
  [1.2345678901234567e19, '1.2345678901234567e+19'],
  [0.5, '0.5'],
  [0, '0.0'],
  [-0, '-0.0'],
  [Infinity, 'inf'],
  [-Infinity, '-inf'],
  [Number.NaN, 'nan'],
];

const STRINGS: [number[], string][] = [
  [[97], "'a'"],
  [[105, 116, 39, 115], '"it\'s"'],
  [[115, 97, 121, 32, 34, 104, 105, 34], '\'say "hi"\''],
  [[105, 116, 39, 115, 32, 34, 120, 34], "'it\\'s \"x\"'"],
  [[92], "'\\\\'"],
  [[10, 9, 13], "'\\n\\t\\r'"],
  [[0, 7, 31, 127], "'\\x00\\x07\\x1f\\x7f'"],
  [[233], "'é'"],
  [[160], "'\\xa0'"],
  [[173], "'\\xad'"],
  [[8232], "'\\u2028'"],
  [[12288], "'\\u3000'"],
  [[8203], "'\\u200b'"],
  [[65279], "'\\ufeff'"],
  [[128512], "'😀'"],
  [[917505], "'\\U000e0001'"],
  [[55296], "'\\ud800'"],
  [[57343], "'\\udfff'"],
  [[57344], "'\\ue000'"],
  [[888], "'\\u0378'"],
  [[1114111], "'\\U0010ffff'"],
  [[], "''"],
];

const BYTES: [number[], string][] = [
  [[97], "b'a'"],
  [[105, 116, 39, 115], 'b"it\'s"'],
  [[115, 97, 121, 32, 34, 104, 105, 34], 'b\'say "hi"\''],
  [[105, 116, 39, 115, 32, 34, 120, 34], "b'it\\'s \"x\"'"],
  [[92], "b'\\\\'"],
  [[10, 9, 13], "b'\\n\\t\\r'"],
  [[0, 127, 128, 255], "b'\\x00\\x7f\\x80\\xff'"],
  [[], "b''"],
];

describe('Python repr', () => {
  for (const [value, repr] of FLOATS) {
    test(`float ${repr}`, () => expect(pyFloatRepr(value)).toBe(repr));
  }

  for (const [codePoints, repr] of STRINGS) {
    test(`str ${repr}`, () => expect(pyStrRepr(codePoints)).toBe(repr));
  }

  for (const [bytes, repr] of BYTES) {
    test(`bytes ${repr}`, () => {
      expect(pyBytesRepr(String.fromCharCode(...bytes))).toBe(repr);
    });
  }

  test('a JS string is read by code points', () => {
    expect(pyStrRepr('a😀')).toBe("'a😀'");
  });

  test('imaginary part, as `repr(complex)` writes it before the j', () => {
    expect(pyImagRepr(1)).toBe('1j');
    expect(pyImagRepr(1.5)).toBe('1.5j');
    expect(pyImagRepr(1e16)).toBe('1e+16j');
    expect(pyImagRepr(0)).toBe('0j');
    expect(pyImagRepr(Infinity)).toBe('infj');
  });
});

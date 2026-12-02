// Float literals are converted by hand (no `Number(text)` or `parseFloat` in package sources): the
// nearest double, ties to even, with overflow to infinity and underflow to zero, like CPython's
// `float(text)`. The table is Python 3.12's `repr(float(text))`. A sweep also compares random literals
// with the engine's own (correctly rounding) `Number(text)`, which is allowed in tests.
import { describe, expect, test } from 'bun:test';

import { parseFormula } from '../formula';
import { dump } from './formula-helpers';

const TABLE: [literal: string, repr: string][] = [
  ['0.1', '0.1'],
  ['0.3', '0.3'],
  ['1e22', '1e+22'],
  ['1e23', '1e+23'],
  ['8.41e21', '8.41e+21'],
  ['1.7976931348623157e308', '1.7976931348623157e+308'],
  ['1.7976931348623158e308', '1.7976931348623157e+308'],
  ['1.797693134862315807e308', '1.7976931348623157e+308'],
  ['1.7976931348623159e308', 'inf'],
  ['1e308', '1e+308'],
  ['1e309', 'inf'],
  ['1e999', 'inf'],
  ['2.2250738585072014e-308', '2.2250738585072014e-308'],
  ['2.225073858507201e-308', '2.225073858507201e-308'],
  ['4.9e-324', '5e-324'],
  ['5e-324', '5e-324'],
  ['2.4703282292062327e-324', '0.0'],
  ['2.4703282292062328e-324', '5e-324'],
  ['1e-323', '1e-323'],
  ['1e-324', '0.0'],
  ['1e-999', '0.0'],
  ['9007199254740993.0', '9007199254740992.0'],
  ['9007199254740993e0', '9007199254740992.0'],
  ['9007199254740992.5', '9007199254740992.0'],
  ['9007199254740994.0', '9007199254740994.0'],
  ['9007199254740995.0', '9007199254740996.0'],
  ['9007199254740993.0000000000000000001', '9007199254740994.0'],
  ['18014398509481985.0', '1.8014398509481984e+16'],
  ['4503599627370497.5', '4503599627370498.0'],
  ['123456789012345678901234567890e0', '1.2345678901234568e+29'],
  ['0.000001', '1e-06'],
  ['1e-5', '1e-05'],
  ['123456789.123456789', '123456789.12345679'],
  ['1e15', '1000000000000000.0'],
  ['1e16', '1e+16'],
  ['123456789012345678.0', '1.2345678901234568e+17'],
  ['5e-310', '5e-310'],
  ['0e999', '0.0'],
  ['0.0e-999', '0.0'],
  ['00.000', '0.0'],
  ['1_0.0_1e1_0', '100100000000.0'],
  ['1e0000000000000000000000000000001', '10.0'],
  ['1e-0000000000000000000000000000001', '0.1'],
  ['1e99999999999999999999', 'inf'],
  ['1e-99999999999999999999', '0.0'],
  ['0.00000000000000000000000000000000000001e40', '100.0'],
];

function valueOf(literal: string): number {
  const parsed = parseFormula(literal);
  if (!parsed.ok || parsed.ast.body.type !== 'Constant')
    throw new Error(`not a constant: ${literal}`);
  const { value } = parsed.ast.body;
  if (value.type !== 'float') throw new Error(`not a float: ${literal}`);
  return value.value;
}

describe('float literals are correctly rounded', () => {
  for (const [literal, repr] of TABLE) {
    test(`${literal} is ${repr}`, () => expect(dump(literal)).toBe(repr));
  }

  test('the extreme doubles are exact', () => {
    expect(Object.is(valueOf('5e-324'), Number.MIN_VALUE)).toBe(true);
    expect(Object.is(valueOf('1.7976931348623157e308'), Number.MAX_VALUE)).toBe(true);
    expect(Object.is(valueOf('2.2250738585072014e-308'), 2.2250738585072014e-308)).toBe(true);
    expect(Object.is(valueOf('0.0'), 0)).toBe(true);
    expect(Object.is(valueOf('1e1000'), Infinity)).toBe(true);
  });

  test('random literals equal the engine conversion', () => {
    let state = 20260182;
    const next = (bound: number): number => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) % bound;
    };
    for (let i = 0; i < 3000; i++) {
      const digits = Array.from({ length: 1 + next(25) }, () => next(10)).join('');
      const point = next(digits.length + 1);
      const mantissa = `${digits.slice(0, point)}.${digits.slice(point)}`.replace(/^\.$/, '0.0');
      const literal = `${mantissa}e${next(700) - 350}`;
      expect(Object.is(valueOf(literal), Number(literal))).toBe(true);
    }
  });

  test('integer-valued floats beyond 2**53 round like int to float conversion', () => {
    for (let i = 0; i < 500; i++) {
      const big = (1n << BigInt(53 + (i % 60))) + BigInt(i * 7919);
      expect(Object.is(valueOf(`${big}.0`), Number(big))).toBe(true);
    }
  });
});

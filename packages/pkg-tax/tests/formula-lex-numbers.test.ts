// Numeric literals: accepted and rejected exactly like CPython 3.12 `ast.parse(mode="eval")`. Expected
// values are Python's own (`repr` of the parsed constant), checked against 3.12 when written.
import { describe, expect, test } from 'bun:test';

import { accepts, dump, rejection } from './formula-helpers';

const VALUES: [source: string, expected: string][] = [
  ['1', '1'],
  ['1_000', '1000'],
  ['1_0_0', '100'],
  ['0x10', '16'],
  ['0XfF', '255'],
  ['0x_f', '15'],
  ['0o7', '7'],
  ['0O17', '15'],
  ['0b1', '1'],
  ['0B_1', '1'],
  ['0b1_0', '2'],
  ['00', '0'],
  ['0_0', '0'],
  ['0e0', '0.0'],
  ['0.0', '0.0'],
  ['00.5', '0.5'],
  ['1e3', '1000.0'],
  ['1E3', '1000.0'],
  ['1e+3', '1000.0'],
  ['1e-3', '0.001'],
  ['1_0e1_0', '100000000000.0'],
  ['.5', '0.5'],
  ['5.', '5.0'],
  ['5.e3', '5000.0'],
  ['1.5_5', '1.55'],
  ['1.5e1_0', '15000000000.0'],
  ['1e0_1', '10.0'],
  ['0_0e1', '0.0'],
  ['01e1', '10.0'],
  ['01.5', '1.5'],
  ['09.5', '9.5'],
  ['0_9.5', '9.5'],
  ['1j', '1j'],
  ['1.5J', '1.5j'],
  ['1e3j', '1000j'],
  ['0j', '0j'],
  ['00j', '0j'],
  ['01j', '1j'],
  ['1_0j', '10j'],
  ['.5j', '0.5j'],
  ['5.j', '5j'],
  ['0x1for x in y', 'BoolOp(Or, [31, Compare(x, [In], [y])])'],
  ['-.01', 'UnaryOp(USub, 0.01)'],
  ['- -1', 'UnaryOp(USub, UnaryOp(USub, 1))'],
  ['+-+1', 'UnaryOp(UAdd, UnaryOp(USub, UnaryOp(UAdd, 1)))'],
];

const REJECTED = [
  '1__0',
  '1_',
  '01',
  '0_1',
  '0x',
  '0xg',
  '0b2',
  '0o8',
  '0b12',
  '0o78',
  '1e',
  '1e+',
  '1e-',
  '1.e',
  '1.0_',
  '1.5_',
  '0x1j',
  '0b1j',
  '0o7j',
  '1a',
  '1ab',
  '1.a',
  '1e3a',
  '1jx',
  '1_j',
  '1._5',
  '1_.5',
  '1e_5',
  '1e5_',
  '0__0',
  '0x__1',
  '0x1_',
  '0xfg',
  '1if',
  '1.real',
  '1_000_',
  '0_',
  '00_',
  '0_.5',
  '1.5.5',
  '.5.5',
  '1..2',
  '1 2',
  '1elsex 2',
  '0x1else',
  '1e1e1',
  '1e1.5',
  '1j2',
  '１',
  '1１',
  '٣',
];

describe('numeric literals', () => {
  for (const [source, expected] of VALUES) {
    test(`${source} parses as ${expected}`, () => expect(dump(source)).toBe(expected));
  }

  for (const source of REJECTED) {
    test(`${JSON.stringify(source)} is rejected`, () => {
      expect(rejection(source)).toBe('invalid_formula');
    });
  }

  test('an identifier starting with an underscore is a name, not a number', () => {
    expect(dump('_1')).toBe('_1');
  });

  test('a number glued to a keyword is accepted, as CPython only warns', () => {
    expect(dump('1if x else 2')).toBe('IfExp(x, 1, 2)');
    expect(dump('x if 1else 2')).toBe('IfExp(1, x, 2)');
    expect(dump('1and 2')).toBe('BoolOp(And, [1, 2])');
    expect(dump('1or 2')).toBe('BoolOp(Or, [1, 2])');
    expect(dump('1in x')).toBe('Compare(1, [In], [x])');
    expect(dump('1is 2')).toBe('Compare(1, [Is], [2])');
    expect(dump('1not in x')).toBe('Compare(1, [NotIn], [x])');
    expect(dump('[x for x in 1if y]')).toBe('ListComp(x, [comprehension(x:Store, 1, [y], 0)])');
  });

  test('integers keep arbitrary precision', () => {
    expect(dump('9007199254740993')).toBe('9007199254740993');
    expect(dump('123456789012345678901234567890')).toBe('123456789012345678901234567890');
    expect(dump('0xffffffffffffffffffff')).toBe('1208925819614629174706175');
  });

  test('decimal integers above 4300 digits are refused like CPython, other bases are not', () => {
    expect(accepts('1'.repeat(4300))).toBe(true);
    expect(rejection('1'.repeat(4301))).toBe('invalid_formula');
    expect(accepts(`0x${'f'.repeat(5000)}`)).toBe(true);
  });
});

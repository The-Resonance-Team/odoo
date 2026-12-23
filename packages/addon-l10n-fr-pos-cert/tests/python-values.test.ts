import { describe, expect, test } from 'bun:test';
import {
  fieldValueToString,
  pythonFloatString,
  pythonListString,
  relationalValueToString,
} from '../index';

describe('pythonFloatString', () => {
  const cases: readonly (readonly [number, string])[] = [
    [1, '1.0'],
    [100, '100.0'],
    [0, '0.0'],
    [-5, '-5.0'],
    [0.5, '0.5'],
    [123.45, '123.45'],
    [2.5, '2.5'],
    [4.2, '4.2'],
    [0.0001, '0.0001'],
    [0.00001, '1e-05'],
    [1e16, '1e+16'],
    [1.23e17, '1.23e+17'],
  ];
  for (const [value, expected] of cases) {
    test(`${value} renders as ${expected}`, () => {
      expect(pythonFloatString(value)).toBe(expected);
    });
  }

  test('negative zero keeps its sign', () => {
    expect(pythonFloatString(-0)).toBe('-0.0');
  });

  test('non-finite values use Python names', () => {
    expect(pythonFloatString(Number.NaN)).toBe('nan');
    expect(pythonFloatString(Number.POSITIVE_INFINITY)).toBe('inf');
    expect(pythonFloatString(Number.NEGATIVE_INFINITY)).toBe('-inf');
  });
});

describe('pythonListString', () => {
  test('matches Python str(list)', () => {
    expect(pythonListString([])).toBe('[]');
    expect(pythonListString([1])).toBe('[1]');
    expect(pythonListString([2, 1])).toBe('[2, 1]');
  });
});

describe('fieldValueToString', () => {
  test('unset Odoo values are False', () => {
    expect(fieldValueToString(false, 'many2one')).toBe('False');
    expect(fieldValueToString(null, 'char')).toBe('False');
    expect(fieldValueToString(undefined, 'datetime')).toBe('False');
  });

  test('booleans, integers and strings', () => {
    expect(fieldValueToString(true, 'boolean')).toBe('True');
    expect(fieldValueToString(false, 'boolean')).toBe('False');
    expect(fieldValueToString(0, 'integer')).toBe('0');
    expect(fieldValueToString(7, 'many2one')).toBe('7');
    expect(fieldValueToString('Order 1', 'char')).toBe('Order 1');
    expect(fieldValueToString('2024-01-02 03:04:05', 'datetime')).toBe('2024-01-02 03:04:05');
  });

  test('Float and Monetary fields render as Python floats', () => {
    expect(fieldValueToString(15, 'float')).toBe('15.0');
    expect(fieldValueToString(15, 'monetary')).toBe('15.0');
    expect(fieldValueToString(0.5, 'float')).toBe('0.5');
  });
});

describe('relationalValueToString', () => {
  test('keeps the ORM sorted order, not the value order', () => {
    expect(relationalValueToString([1, 2], [2, 1])).toBe('[2, 1]');
  });

  test('empty values are an empty list', () => {
    expect(relationalValueToString([], [2, 1])).toBe('[]');
    expect(relationalValueToString(false, [2, 1])).toBe('[]');
  });

  test('a comodel with no collected ids behaves like the empty map', () => {
    expect(relationalValueToString([5], [])).toBe('[]');
  });

  test('duplicate ids collapse through the set intersection', () => {
    expect(relationalValueToString([2, 2], [1, 2])).toBe('[2]');
  });
});

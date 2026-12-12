import { describe, expect, test } from 'bun:test';

import { formatPythonFloat, pythonRound, tokensMatch } from '../index';

// CPython round() and str(float) semantics used by iap_account.py:56-60 and
// iap_service_pack.py:20-23. Expected values were produced with CPython 3.

describe('pythonRound', () => {
  test('ties round to even over the exact binary value', () => {
    expect(pythonRound(2.5, 0)).toBe(2);
    expect(pythonRound(3.5, 0)).toBe(4);
    // 2.675 is 2.67499999... in binary, so CPython gives 2.67.
    expect(pythonRound(2.675, 2)).toBe(2.67);
    expect(pythonRound(1.23456, 4)).toBe(1.2346);
  });

  test('NaN and infinity raise like Python', () => {
    expect(() => pythonRound(Number.NaN, 2)).toThrow();
    expect(() => pythonRound(Number.POSITIVE_INFINITY, 2)).toThrow();
  });
});

describe('formatPythonFloat', () => {
  test('fixed notation keeps the fractional part', () => {
    expect(formatPythonFloat(1)).toBe('1.0');
    expect(formatPythonFloat(1.5)).toBe('1.5');
    expect(formatPythonFloat(100)).toBe('100.0');
    expect(formatPythonFloat(0.0001)).toBe('0.0001');
    expect(formatPythonFloat(1e15)).toBe('1000000000000000.0');
    expect(formatPythonFloat(1234567890123456)).toBe('1234567890123456.0');
  });

  test('exponential notation matches Python', () => {
    expect(formatPythonFloat(0.00001)).toBe('1e-05');
    expect(formatPythonFloat(1e16)).toBe('1e+16');
    expect(formatPythonFloat(1.5e-7)).toBe('1.5e-07');
  });

  test('negative zero is signed', () => {
    expect(formatPythonFloat(-0)).toBe('-0.0');
    expect(formatPythonFloat(0)).toBe('0.0');
  });
});

describe('tokensMatch', () => {
  test('equal tokens match and any difference does not', () => {
    expect(tokensMatch('abc+disabled', 'abc+disabled')).toBe(true);
    expect(tokensMatch('abc', 'abd')).toBe(false);
    expect(tokensMatch('abc', 'abcd')).toBe(false);
    expect(tokensMatch('', '')).toBe(true);
  });
});

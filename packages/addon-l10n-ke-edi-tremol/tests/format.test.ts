import { describe, expect, test } from 'bun:test';

import {
  decodeCp1251,
  formatPythonFixed,
  l10nKeFmt,
  pythonFloatStr,
  pythonRound,
  stripKeChars,
  trimFixedZeros,
} from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:53-63 and the Python
// float formatting the serialisers rely on (account_move.py:219-220, 230-237).

describe('_l10n_ke_fmt (account_move.py:53-63)', () => {
  test('removes non-alphanumeric characters and left-justifies', () => {
    expect(decodeCp1251(l10nKeFmt('A-000/123 456_F', 14))).toBe('A000123 456F  ');
  });

  test('truncates to the byte length', () => {
    expect(decodeCp1251(l10nKeFmt('abcdef', 3))).toBe('abc');
  });

  test('does not justify when ljust is false', () => {
    expect(decodeCp1251(l10nKeFmt('abc', 6, false))).toBe('abc');
  });

  test('falsy values format as the empty string', () => {
    expect(decodeCp1251(l10nKeFmt(null, 3))).toBe('   ');
    expect(decodeCp1251(l10nKeFmt(undefined, 3))).toBe('   ');
    expect(decodeCp1251(l10nKeFmt(0, 2))).toBe('  ');
  });

  test('numbers are stringified', () => {
    expect(decodeCp1251(l10nKeFmt(16, 3))).toBe('16 ');
  });

  test('stripKeChars keeps only letters, digits and spaces', () => {
    expect(stripKeChars("Sirius Cybernetics Corp. '42'")).toBe('Sirius Cybernetics Corp 42');
  });
});

describe('cp1251 codec', () => {
  test('decodes the Cyrillic single-byte range', () => {
    expect(decodeCp1251(Uint8Array.of(0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2))).toBe('Привет');
  });
});

describe('Python float formatting', () => {
  test('str(float) keeps .0 for integral values', () => {
    expect(pythonFloatStr(10)).toBe('10.0');
    expect(pythonFloatStr(16)).toBe('16.0');
    expect(pythonFloatStr(0)).toBe('0.0');
    expect(pythonFloatStr(-0)).toBe('-0.0');
  });

  test('str(float) uses shortest round-trip digits', () => {
    expect(pythonFloatStr(0.5)).toBe('0.5');
    expect(pythonFloatStr(1234.56)).toBe('1234.56');
    expect(pythonFloatStr(123.45)).toBe('123.45');
  });

  test('str(float) follows Python scientific-notation thresholds', () => {
    expect(pythonFloatStr(0.0001)).toBe('0.0001');
    expect(pythonFloatStr(0.00001)).toBe('1e-05');
    expect(pythonFloatStr(1.5e-7)).toBe('1.5e-07');
    expect(pythonFloatStr(1e16)).toBe('1e+16');
  });

  test('round is half to even', () => {
    expect(pythonRound(2.5, 0)).toBe(2);
    expect(pythonRound(3.5, 0)).toBe(4);
    expect(pythonRound(-2.5, 0)).toBe(-2);
    expect(pythonRound(0.125, 2)).toBe(0.12);
    expect(pythonRound(2.675, 2)).toBe(2.67);
    expect(pythonRound(1160, 2)).toBe(1160);
  });

  test("'%.5f' then rstrip('0').rstrip('.')", () => {
    expect(trimFixedZeros(formatPythonFixed(11.6, 5))).toBe('11.6');
    expect(trimFixedZeros(formatPythonFixed(1160, 5))).toBe('1160');
    expect(trimFixedZeros(formatPythonFixed(1234.56, 5))).toBe('1234.56');
    expect(trimFixedZeros(formatPythonFixed(0, 5))).toBe('0');
  });
});

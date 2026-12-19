import { describe, expect, test } from 'bun:test';

import { removeCurrencySymbol } from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:1307-1334.

describe('removeCurrencySymbol', () => {
  test('plain numbers are returned unchanged', () => {
    expect(removeCurrencySymbol('12.34')).toBe('12.34');
    expect(removeCurrencySymbol(' 1,234.5 ')).toBe('1,234.5');
    expect(removeCurrencySymbol('-7')).toBe('-7');
  });

  test('a known currency symbol is stripped on either side', () => {
    const known = (symbol: string) => symbol === '$' || symbol === 'EUR';
    expect(removeCurrencySymbol('$ 12.34', known)).toBe('12.34');
    expect(removeCurrencySymbol('12.34 $', known)).toBe('12.34');
    expect(removeCurrencySymbol('EUR12.34', known)).toBe('12.34');
  });

  test('an unknown currency symbol is not a number', () => {
    expect(removeCurrencySymbol('$ 12.34')).toBe(false);
    expect(removeCurrencySymbol('abc')).toBe(false);
  });

  test('parentheses mean a negative value', () => {
    const known = () => true;
    expect(removeCurrencySymbol('(12.34)', known)).toBe('-12.34');
    expect(removeCurrencySymbol('($ 12.34)', known)).toBe('-12.34');
  });

  test('more than two non-empty groups is not a number', () => {
    expect(removeCurrencySymbol('12 34 56')).toBe(false);
    expect(removeCurrencySymbol('2024-01-02')).toBe(false);
  });
});

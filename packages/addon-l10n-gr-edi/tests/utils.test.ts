import { describe, expect, test } from 'bun:test';

import { getPreErrorString, streetSplit } from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/utils.py (Odoo 20). The addon has no
// unit test for these helpers; the cases below exercise each branch of the
// two regular expressions and the empty/None guards.

describe('streetSplit (utils.py:4-25)', () => {
  test('empty input yields empty parts', () => {
    expect(streetSplit('')).toEqual({ streetName: '', streetNumber: '' });
    expect(streetSplit(null)).toEqual({ streetName: '', streetNumber: '' });
    expect(streetSplit(undefined)).toEqual({ streetName: '', streetNumber: '' });
  });

  test('a trailing number is split off', () => {
    expect(streetSplit('Odos Str 10')).toEqual({ streetName: 'Odos Str', streetNumber: '10' });
    expect(streetSplit('Kallirois Str 5')).toEqual({
      streetName: 'Kallirois Str',
      streetNumber: '5',
    });
  });

  test('a trailing number with letter and separator is split off', () => {
    expect(streetSplit('Λεωφόρος Αλεξάνδρας 12Α')).toEqual({
      streetName: 'Λεωφόρος Αλεξάνδρας',
      streetNumber: '12Α',
    });
    expect(streetSplit('Main Street 12/3')).toEqual({
      streetName: 'Main Street',
      streetNumber: '12/3',
    });
    expect(streetSplit('Main Street 12-3 B')).toEqual({
      streetName: 'Main Street',
      streetNumber: '12-3 B',
    });
  });

  test('a leading number is split off when no trailing number exists', () => {
    expect(streetSplit('10 Downing St')).toEqual({ streetName: 'Downing St', streetNumber: '10' });
    expect(streetSplit('12Α Λεωφόρος Αλεξάνδρας')).toEqual({
      streetName: 'Λεωφόρος Αλεξάνδρας',
      streetNumber: '12Α',
    });
  });

  test('the trailing-number pattern wins over the leading one', () => {
    // The first regex matches "105 58", so no leading split is attempted.
    expect(streetSplit('105 58 Athens')).toEqual({ streetName: '105', streetNumber: '58 Athens' });
  });

  test('a street without a number is kept whole', () => {
    expect(streetSplit('Only a name')).toEqual({ streetName: 'Only a name', streetNumber: '' });
  });

  test('the street is stripped before matching', () => {
    expect(streetSplit('  Main Street 12  ')).toEqual({
      streetName: 'Main Street',
      streetNumber: '12',
    });
  });
});

describe('getPreErrorString (utils.py:27-29)', () => {
  test('joins messages in dictionary order', () => {
    expect(
      getPreErrorString({
        first: { message: 'Missing myDATA Invoice Type.' },
        second: { message: 'Missing tax on line 1.' },
      }),
    ).toBe('Missing myDATA Invoice Type.\nMissing tax on line 1.');
  });

  test('an empty dictionary yields an empty string', () => {
    expect(getPreErrorString({})).toBe('');
  });
});

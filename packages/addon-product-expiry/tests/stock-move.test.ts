import { describe, expect, test } from 'bun:test';

import {
  computeExpirationContextDate,
  computeFormattingOptions,
  computeGeneratedLotLineVals,
  computeSerialMoveLineCommands,
  computeStringIntoFieldData,
} from '../index';

// Odoo 20 source: odoo-old/addons/product_expiry/models/stock_move_line.py
// and stock_move.py (pinned 67611077d3ee), lines cited per describe. Odoo
// cases: addons/product_expiry/tests/test_generate_serial_numbers.py and
// test_stock_lot.py.

describe('computeGeneratedLotLineVals (action_generate_lot_line_vals, stock_move.py:18-34)', () => {
  // test_set_multiple_lot_name_with_expiration_date_05_import_dates
  // (test_generate_serial_numbers.py:158-211).
  const base = {
    productUseExpirationDate: true,
    pickingScheduledDate: null,
    today: '2025-09-13 00:00:00',
    productExpirationTime: 10,
    lotExpirationDates: new Map([[42n, '2030-01-01 00:00:00']]),
  };

  test('a given date wins, a missing one defaults, a lot keeps its own date', () => {
    expect(
      computeGeneratedLotLineVals({
        ...base,
        valsList: [{ expiration_date: '2025-12-31 00:00:00' }, {}, { lot_id: { id: 42n } }],
      }),
    ).toEqual([
      { expiration_date: '2025-12-31 00:00:00' },
      { expiration_date: '2025-09-23 00:00:00' },
      { lot_id: { id: 42n }, expiration_date: '2030-01-01 00:00:00' },
    ]);
  });

  test('the picking scheduled date is used when set', () => {
    expect(
      computeGeneratedLotLineVals({
        ...base,
        pickingScheduledDate: '2025-10-01 12:00:00',
        valsList: [{}],
      }),
    ).toEqual([{ expiration_date: '2025-10-11 12:00:00' }]);
  });

  // test_set_multiple_lot_name_with_expiration_date_02_product_dont_use_expiration_date
  // (test_generate_serial_numbers.py:74-97).
  test('a non-expirable product leaves the values untouched', () => {
    const valsList = [{ lot_id: { id: 42n } }, {}];
    expect(
      computeGeneratedLotLineVals({ ...base, productUseExpirationDate: false, valsList }),
    ).toEqual(valsList);
  });
});

describe('computeSerialMoveLineCommands (_generate_serial_move_line_commands, stock_move.py:36-45)', () => {
  // test_generate_serial_with_expiration (test_generate_serial_numbers.py:282-305).
  test('commands without an expiration date get today plus the expiration time', () => {
    expect(
      computeSerialMoveLineCommands({
        commands: [
          [0, 0, { lot_name: 'A' }],
          [0, 0, { lot_name: 'B', expiration_date: '2025-01-01 00:00:00' }],
        ],
        productUseExpirationDate: true,
        today: '2025-09-13 08:00:00',
        productExpirationTime: 2,
      }),
    ).toEqual([
      [0, 0, { lot_name: 'A', expiration_date: '2025-09-15 08:00:00' }],
      [0, 0, { lot_name: 'B', expiration_date: '2025-01-01 00:00:00' }],
    ]);
  });
});

describe('computeStringIntoFieldData (_convert_string_into_field_data, stock_move.py:47-58)', () => {
  test('a super result wins', () => {
    expect(
      computeStringIntoFieldData({
        baseResult: { quantity: 7 },
        parsedDateTime: '2025-05-03 00:00:00',
        moveExists: true,
        moveUseExpirationDate: true,
      }),
    ).toEqual({ quantity: 7 });
  });

  test('a parsed date becomes the expiration date', () => {
    expect(
      computeStringIntoFieldData({
        baseResult: false,
        parsedDateTime: '2025-05-03 00:00:00',
        moveExists: true,
        moveUseExpirationDate: true,
      }),
    ).toEqual({ expiration_date: '2025-05-03 00:00:00' });
  });

  // test_set_multiple_lot_name_with_expiration_date_02_product_dont_use_expiration_date
  // (test_generate_serial_numbers.py:74-97): the dates are ignored.
  test('a move whose product does not use expiration dates ignores the date', () => {
    expect(
      computeStringIntoFieldData({
        baseResult: false,
        parsedDateTime: '2025-05-03 00:00:00',
        moveExists: true,
        moveUseExpirationDate: false,
      }),
    ).toBe('ignore');
  });

  test('an unparsed string keeps the falsy result', () => {
    expect(
      computeStringIntoFieldData({
        baseResult: false,
        parsedDateTime: null,
        moveExists: true,
        moveUseExpirationDate: true,
      }),
    ).toBe(false);
  });
});

describe('computeFormattingOptions (_get_formating_options, stock_move.py:60-91)', () => {
  // test_set_multiple_lot_name_with_expiration_date_01 (test_generate_serial_numbers.py:32-72).
  test('a first value above 12 followed by a small one is a day', () => {
    expect(
      computeFormattingOptions({
        strings: ['13/05/25'],
        options: {},
        userLangDateFormat: '%m/%d/%y',
      }),
    ).toEqual({ dayfirst: true });
  });

  test('a first value above 31 is a year', () => {
    expect(
      computeFormattingOptions({
        strings: ['89/05/04'],
        options: {},
        userLangDateFormat: '%d/%m/%y',
      }),
    ).toEqual({ yearfirst: true });
  });

  test('a lettered first value is assumed to be the month', () => {
    expect(
      computeFormattingOptions({
        strings: ['march 01 2077'],
        options: {},
        userLangDateFormat: '%d/%m/%y',
      }),
    ).toEqual({});
  });

  // test_set_multiple_lot_name_with_expiration_date_03_adaptive_date_format
  // (test_generate_serial_numbers.py:99-138).
  test('an ambiguous pair falls back to the user language format', () => {
    expect(
      computeFormattingOptions({
        strings: ['06/05/25'],
        options: {},
        userLangDateFormat: '%d/%m/%y',
      }),
    ).toEqual({ dayfirst: true });
    expect(
      computeFormattingOptions({
        strings: ['06/05/25'],
        options: {},
        userLangDateFormat: '%y/%m/%d',
      }),
    ).toEqual({ yearfirst: true });
    expect(
      computeFormattingOptions({
        strings: ['06/05/25'],
        options: {},
        userLangDateFormat: '%m/%d/%y',
      }),
    ).toEqual({});
  });

  test('a single token carries no date data', () => {
    expect(
      computeFormattingOptions({
        strings: ['ln05\t1989.04'],
        options: {},
        userLangDateFormat: '%d/%m/%y',
      }),
    ).toEqual({});
  });
});

describe('computeExpirationContextDate (_update_reserved_quantity :93-96, _get_available_quantity :98-100)', () => {
  test('an expirable product searches with the move date', () => {
    expect(
      computeExpirationContextDate({
        productUseExpirationDate: true,
        moveDate: '2026-12-17 10:00:00',
      }),
    ).toBe('2026-12-17 10:00:00');
    expect(
      computeExpirationContextDate({
        productUseExpirationDate: false,
        moveDate: '2026-12-17 10:00:00',
      }),
    ).toBeNull();
  });
});

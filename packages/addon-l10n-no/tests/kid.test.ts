import { describe, expect, test } from 'bun:test';

import { NorwayKidError, kidReference, luhnCheckDigit, luhnIsValid } from '@odoo/addon-l10n-no';

describe('luhn (stdnum.luhn)', () => {
  test('calculates the classic Luhn check digit', () => {
    expect(luhnCheckDigit('7992739871')).toBe('3');
  });

  test('validates a number with its check digit', () => {
    expect(luhnIsValid('79927398713')).toBe(true);
    expect(luhnIsValid('79927398710')).toBe(false);
  });

  test('accepts an empty body (check digit 0) and rejects non-digits', () => {
    expect(luhnCheckDigit('')).toBe('0');
    expect(luhnIsValid('0')).toBe(true);
    expect(luhnIsValid('12a')).toBe(false);
  });

  test('rejects a non-digit body instead of coercing it', () => {
    expect(() => luhnCheckDigit('12a')).toThrow(NorwayKidError);
    try {
      luhnCheckDigit('12a');
    } catch (error) {
      expect((error as NorwayKidError).code).toBe('not_digits');
    }
  });
});

describe('kidReference (_get_kid_number, account_move.py:25-29)', () => {
  test('pads partner id and invoice digits to 7 and appends the check digit', () => {
    // partner 1 -> 0000001; INV/2026/0001 -> 20260001 -> last 7 0260001;
    // body 00000010260001 -> check digit 2.
    expect(kidReference(1, 'INV/2026/0001')).toBe('000000102600012');
  });

  test('the Odoo journal label example is a valid KID', () => {
    // account_journal.py:12 labels the model 'Norway (000001024000083)'.
    expect(luhnIsValid('000001024000083')).toBe(true);
    expect(luhnCheckDigit('00000102400008')).toBe('3');
  });

  test('keeps only the last 7 digits of a long partner id', () => {
    // 12345678 -> 2345678, body 23456780000000 -> check digit 8.
    expect(kidReference(12345678, '')).toBe('234567800000008');
    expect(luhnIsValid(kidReference(12345678, ''))).toBe(true);
  });

  test('strips non-digits from the move name and handles a null name', () => {
    expect(kidReference(1, 'INV/2026/0001')).toBe(kidReference(1, '20260001'));
    expect(kidReference(1, null)).toBe(kidReference(1, ''));
    expect(kidReference(1, '/')).toBe(kidReference(1, ''));
  });

  test('zfills a short invoice number', () => {
    // '42' -> 0000042
    expect(kidReference(1, '42')).toBe('00000010000042' + luhnCheckDigit('00000010000042'));
  });

  test('documents the Unicode-digit gap: only ASCII 0-9 are kept', () => {
    expect(kidReference(1, '\u0661\u0662')).toBe(kidReference(1, ''));
  });
});

import { describe, expect, test } from 'bun:test';
import {
  DEFAULT_FILENAME_SEQUENCE,
  FATTURAPA_FILENAME_RE,
  generateFatturaFilename,
  progressiveNumber,
  transactionIdFromFilename,
} from '@odoo/addon-l10n-it-edi';

describe('FatturaPA file names', () => {
  test('the base-62 progressive number is zero-padded to five', () => {
    // account_move.py:2352-2381.
    expect(DEFAULT_FILENAME_SEQUENCE).toBe(62 ** 4);
    expect(progressiveNumber(0)).toBe('00000');
    expect(progressiveNumber(61)).toBe('0000z');
    expect(progressiveNumber(62)).toBe('00010');
    expect(progressiveNumber(DEFAULT_FILENAME_SEQUENCE)).toBe('10000');
  });

  test('the file name is country, fiscal code and progressive', () => {
    expect(
      generateFatturaFilename({
        countryCode: 'IT',
        codiceFiscale: '01234560157',
        sequenceNumber: DEFAULT_FILENAME_SEQUENCE,
      }),
    ).toBe('IT01234560157_10000.xml');
    // The sequence arrives as text and Odoo keeps only its decimal digits.
    expect(
      generateFatturaFilename({
        countryCode: 'IT',
        codiceFiscale: '01234560157',
        sequenceNumber: 'SEQ/14776336',
      }),
    ).toBe('IT01234560157_10000.xml');
    expect(
      generateFatturaFilename({
        countryCode: 'IT',
        codiceFiscale: null,
        sequenceNumber: 62,
      }),
    ).toBe('IT_00010.xml');
  });

  test('the official pattern accepts xml and signed p7m, prefix uppercase', () => {
    // account_move.py:29.
    expect(FATTURAPA_FILENAME_RE.test('IT01234567890_FPR01.xml')).toBe(true);
    expect(FATTURAPA_FILENAME_RE.test('IT01234567890_FPR01.xml.p7m')).toBe(true);
    expect(FATTURAPA_FILENAME_RE.test('IT01234567890_FPR01.XML')).toBe(true);
    expect(FATTURAPA_FILENAME_RE.test('IT01234567890_FPR01.Xml.P7M')).toBe(true);
    expect(FATTURAPA_FILENAME_RE.test('it01234567890_FPR01.xml')).toBe(false);
    expect(FATTURAPA_FILENAME_RE.test('IT01234567890_FPR01.pdf')).toBe(false);
  });

  test('a downloaded file maps back to its transaction id', () => {
    // account_move.py:1376-1385.
    const map = new Map([['IT01234567890_FPR01', 'transaction-1']]);
    expect(transactionIdFromFilename('IT01234567890_FPR01.xml', map)).toBe('transaction-1');
    expect(transactionIdFromFilename('IT01234567890_FPR01_2.xml', map)).toBe('transaction-1');
    expect(transactionIdFromFilename('IT01234567890_FPR02.xml', map)).toBeUndefined();
  });
});

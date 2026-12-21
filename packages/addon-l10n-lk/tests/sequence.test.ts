import { describe, expect, test } from 'bun:test';

import {
  LK_MONTH_ABBR,
  LK_MONTH_BY_ABBR,
  LK_TAX_INVOICE_FORMAT,
  LK_TAX_INVOICE_MAX_LENGTH,
  checkLkSequenceLength,
  formatLkTaxInvoice,
  lkDeduceSequenceNumberReset,
  lkLastSequence,
  lkNextSequenceFormat,
  lkSequenceFormatParam,
  lkSequenceMatchesDate,
  lkSqlSeqRegex,
  lkStartingSequence,
  matchLkTaxInvoice,
  parseLkDate,
  truncateLkYear,
  type LkSequenceCandidate,
} from '@odoo/addon-l10n-lk';

const today = '2026-05-15';

describe('LK tax invoice sequence format (l10n_lk account_move.py)', () => {
  test('all twelve month abbreviations are hardcoded', () => {
    // account_move.py:13-27
    expect(Object.values(LK_MONTH_ABBR)).toEqual([
      'JAN',
      'FEB',
      'MAR',
      'APR',
      'MAY',
      'JUN',
      'JUL',
      'AUG',
      'SEP',
      'OCT',
      'NOV',
      'DEC',
    ]);
    expect(LK_MONTH_BY_ABBR.MAY).toBe(5);
    expect(LK_MONTH_BY_ABBR.DEC).toBe(12);
  });

  test('starting sequence is YYMMM_QQQQ_00000', () => {
    // account_move.py:182-188; Odoo test_get_starting_sequence_format
    expect(lkStartingSequence('BRN01', { today })).toBe('26MAY_BRN01_00000');
    expect(lkStartingSequence('BRN01', { date: '2025-12-31', today })).toBe('25DEC_BRN01_00000');
    expect(lkStartingSequence('BRN01', { invoiceDate: '2026-01-01', today })).toBe(
      '26JAN_BRN01_00000',
    );
  });

  test('journal codes are used as-is', () => {
    // Odoo test_journal_code_handling
    expect(lkStartingSequence('lowcode', { today })).toBe('26MAY_lowcode_00000');
    expect(lkStartingSequence('BR24X', { today })).toBe('26MAY_BR24X_00000');
    expect(lkStartingSequence('BR-NC', { today })).toBe('26MAY_BR-NC_00000');
    expect(lkStartingSequence('BRANCH1', { today })).toBe('26MAY_BRANCH1_00000');
  });

  test('the regex matches YYMMM_QQQQ_XXXXX', () => {
    // account_move.py:29-31
    expect(matchLkTaxInvoice('26MAY_BRN01_00001')).toEqual({
      year: '26',
      monthAbbr: 'MAY',
      journalCode: 'BRN01',
      seq: '00001',
      suffix: '',
    });
    expect(matchLkTaxInvoice('26JUN_BR24X1_00001')?.journalCode).toBe('BR24X1');
    expect(matchLkTaxInvoice('25DEC_lowcode_00001')?.journalCode).toBe('lowcode');
    expect(matchLkTaxInvoice('26MAY_BRN01_00001ABC')?.suffix).toBe('ABC');
    expect(matchLkTaxInvoice('26MAY_BR-NC_00001')).toBeNull();
    expect(matchLkTaxInvoice('26may_BRN01_00001')).toBeNull();
    expect(matchLkTaxInvoice(null)).toBeNull();
    expect(matchLkTaxInvoice('')).toBeNull();
  });

  test('the SQL regex has no named groups and no lazy quantifier', () => {
    // account_move.py:40-51; Odoo test_lk_sql_seq_regex
    const pattern = lkSqlSeqRegex();
    expect(pattern).not.toContain('?<');
    expect(pattern).not.toContain('*?');
    const regex = new RegExp(pattern);
    expect(regex.test('26MAY_BRN01_00001')).toBe(true);
    expect(regex.test('26JUN_BR24X1_00001')).toBe(true);
    expect(regex.test('not-an-lk-name')).toBe(false);
  });

  test('format params carry the ten LK keys', () => {
    // account_move.py:196-214; Odoo test_sequence_format_params
    const param = lkSequenceFormatParam('26MAY_BRN01_00001');
    expect(param?.format).toBe(LK_TAX_INVOICE_FORMAT);
    expect(param?.values).toEqual({
      year: 26,
      year_length: 2,
      year_end: 0,
      year_end_length: 0,
      month: 5,
      month_abbr: 'MAY',
      journal_code: 'BRN01',
      seq: 1,
      seq_length: 5,
      suffix: '',
    });
    expect(Object.keys(param?.values ?? {})).toHaveLength(10);
  });

  test('format params fall back for non-LK names and unknown months', () => {
    expect(lkSequenceFormatParam('INV/2026/00001')).toBeNull();
    expect(lkSequenceFormatParam('26XYZ_BRN01_00001')).toBeNull();
    expect(lkSequenceFormatParam(null)).toBeNull();
  });

  test('next format refreshes year and month from the move date', () => {
    // account_move.py:217-226
    const may = lkSequenceFormatParam('26MAY_BRN01_00001');
    if (!may) throw new Error('missing param');
    const june = lkNextSequenceFormat(may, { date: '2026-06-01', today });
    expect(june.values.month).toBe(6);
    expect(june.values.month_abbr).toBe('JUN');
    expect(june.values.year).toBe(26);
    expect(formatLkTaxInvoice({ ...june.values, seq: june.values.seq + 1 })).toBe(
      '26JUN_BRN01_00002',
    );

    const december = lkSequenceFormatParam('25DEC_BRN01_00001');
    if (!december) throw new Error('missing param');
    const january = lkNextSequenceFormat(december, { date: '2026-01-01', today });
    expect(formatLkTaxInvoice({ ...january.values, seq: january.values.seq + 1 })).toBe(
      '26JAN_BRN01_00002',
    );
  });

  test('a 4-digit year keeps its length', () => {
    const param = lkSequenceFormatParam('2026MAY_BRN01_00001');
    expect(param).toBeNull();
    expect(truncateLkYear(2026, 2)).toBe(26);
    expect(truncateLkYear(2026, 4)).toBe(2026);
  });

  test('sequence matches the invoice date', () => {
    // account_move.py:164-180; Odoo test_sequence_matches_date
    expect(lkSequenceMatchesDate('26MAY_BRN01_00001', '2026-05-15')).toBe(true);
    expect(lkSequenceMatchesDate('26JUN_BRN01_00001', '2026-05-15')).toBe(false);
    expect(lkSequenceMatchesDate('27MAY_BRN01_00001', '2026-05-15')).toBe(false);
    expect(lkSequenceMatchesDate('26MAY_BRN01_00001', null)).toBe(true);
    // Non-LK names and unknown months defer to the standard implementation.
    expect(lkSequenceMatchesDate('INV/2026/00001', '2026-05-15')).toBeNull();
    expect(lkSequenceMatchesDate('26XYZ_BRN01_00001', '2026-05-15')).toBeNull();
    expect(lkSequenceMatchesDate(null, '2026-05-15')).toBeNull();
  });

  test('the 40-character limit is enforced at the boundary', () => {
    // account_move.py:54-65; Odoo test_constrains_l10n_lk_sequence_length
    const valid = '26MAY_BRN01_0000000000000000000000000000';
    expect(valid).toHaveLength(LK_TAX_INVOICE_MAX_LENGTH);
    expect(checkLkSequenceLength(valid, true)).toBeNull();
    const invalid = `${valid}0`;
    expect(invalid).toHaveLength(41);
    expect(checkLkSequenceLength(invalid, true)).toBe(
      `Invoice number exceeds 40 characters: ${invalid}`,
    );
    expect(checkLkSequenceLength(invalid, false)).toBeNull();
    expect(checkLkSequenceLength(null, true)).toBeNull();
  });

  test('sequences never reset', () => {
    // account_move.py:190-194
    expect(lkDeduceSequenceNumberReset('26MAY_BRN01_00001')).toBe('never');
    expect(lkDeduceSequenceNumberReset('INV/2026/00001')).toBeNull();
  });

  test('last sequence picks the greatest sequence number of the journal', () => {
    // account_move.py:131-162
    const candidates: LkSequenceCandidate[] = [
      {
        id: 1,
        journalId: 1,
        name: '26MAY_BRN01_00001',
        sequenceNumber: 1,
        sequencePrefix: '26MAY_BRN01_',
      },
      {
        id: 2,
        journalId: 1,
        name: '26JUN_BRN01_00002',
        sequenceNumber: 2,
        sequencePrefix: '26JUN_BRN01_',
      },
      {
        id: 3,
        journalId: 2,
        name: '26MAY_BANK2_00009',
        sequenceNumber: 9,
        sequencePrefix: '26MAY_BANK2_',
      },
      { id: 4, journalId: 1, name: 'not-an-lk-name', sequenceNumber: 99, sequencePrefix: 'x' },
      { id: 5, journalId: 1, name: '/', sequenceNumber: 100, sequencePrefix: 'x' },
    ];
    expect(lkLastSequence(candidates, { journalId: 1 })).toBe('26JUN_BRN01_00002');
    expect(lkLastSequence(candidates, { journalId: 1, excludeId: 2 })).toBe('26MAY_BRN01_00001');
    expect(lkLastSequence(candidates, { journalId: 1, withPrefix: '26MAY_BRN01_' })).toBe(
      '26MAY_BRN01_00001',
    );
    expect(lkLastSequence(candidates, { journalId: 2 })).toBe('26MAY_BANK2_00009');
    expect(lkLastSequence(candidates, { journalId: 3 })).toBeNull();
    expect(lkLastSequence([], { journalId: 1 })).toBeNull();
  });

  test('dates parse as YYYY-MM-DD and reject anything else', () => {
    expect(parseLkDate('2026-05-15')).toEqual({ year: 2026, month: 5, day: 15 });
    expect(() => parseLkDate('15/05/2026')).toThrow('expected YYYY-MM-DD');
    expect(() => parseLkDate('2026-13-01')).toThrow('invalid date');
  });
});

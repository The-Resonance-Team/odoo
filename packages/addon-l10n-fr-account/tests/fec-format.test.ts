import { describe, expect, test } from 'bun:test';

import {
  btrimFecChars,
  FEC_HEADER,
  fecDate,
  fecDebitCredit,
  fecInitialPartnerAuxNumber,
  fecLineDebitCredit,
  fecLinePartnerAuxLabel,
  fecLinePartnerAuxNumber,
  fecMoveLineLabel,
  fecPieceDate,
  fecPieceRef,
  formatFecAmount,
  formatFecRow,
  removeTrailingNewline,
  sanitizeFecText,
} from '@odoo/addon-l10n-fr-account';

/**
 * Amount vectors are the expected FEC rows of
 * odoo-old/addons/l10n_fr_account/tests/test_fec_export.py (for example
 * ' 000000000003000,00' and '-000000000001000,00'); the rest follows the SQL
 * expressions of wizard/account_fr_fec_export_wizard.py.
 */
describe('FEC row formatting', () => {
  test('the header has the 18 FEC columns in order', () => {
    expect(FEC_HEADER).toHaveLength(18);
    expect(FEC_HEADER[0]).toBe('JournalCode');
    expect(FEC_HEADER[11]).toBe('Debit');
    expect(FEC_HEADER[12]).toBe('Credit');
    expect(FEC_HEADER[17]).toBe('Idevise');
  });

  test('rows use | and CRLF, quoting like the Python csv writer', () => {
    expect(formatFecRow(['a', 'b'])).toBe('a|b\r\n');
    expect(formatFecRow([])).toBe('\r\n');
    expect(formatFecRow([null, undefined])).toBe('|\r\n');
    expect(formatFecRow([1, 2n])).toBe('1|2\r\n');
    expect(formatFecRow(['a|b'])).toBe('"a|b"\r\n');
    expect(formatFecRow(['a"b'])).toBe('"a""b"\r\n');
    expect(formatFecRow(['a\nb'])).toBe('"a\nb"\r\n');
    expect(formatFecRow(['a\rb'])).toBe('"a\rb"\r\n');
  });

  test("amounts are to_char(..., '000000000000000D99') with a comma", () => {
    expect(formatFecAmount(3000)).toBe(' 000000000003000,00');
    expect(formatFecAmount(-1000)).toBe('-000000000001000,00');
    expect(formatFecAmount(0)).toBe(' 000000000000000,00');
    expect(formatFecAmount(1.005)).toBe(' 000000000000001,01');
    expect(formatFecAmount(0.004)).toBe(' 000000000000000,00');
    expect(formatFecAmount(123456789012345)).toBe(' 123456789012345,00');
  });

  test('balances format the sign side and zero both sides', () => {
    expect(fecDebitCredit(3000)).toEqual({ debit: ' 000000000003000,00', credit: '0,00' });
    expect(fecDebitCredit(-3000)).toEqual({ debit: '0,00', credit: ' 000000000003000,00' });
    expect(fecDebitCredit(0)).toEqual({ debit: '0,00', credit: '0,00' });
  });

  test('move-line debit and credit keep zero as 0,00', () => {
    expect(fecLineDebitCredit(1000, 0)).toEqual({ debit: ' 000000000001000,00', credit: '0,00' });
    expect(fecLineDebitCredit(0, 0)).toEqual({ debit: '0,00', credit: '0,00' });
  });

  test('text sanitization replaces pipes and treats control characters by mode', () => {
    const value = 'a|b\tc\nd\re';
    expect(sanitizeFecText(value)).toBe('a/b c d e');
    expect(sanitizeFecText(value, 'remove')).toBe('a/bc\nd\re');
    expect(sanitizeFecText(value, 'none')).toBe('a/b\tc\nd\re');
    expect(sanitizeFecText(null)).toBe('');
  });

  test('dates are YYYYMMDD and piece dates prefer the invoice date', () => {
    expect(fecDate('2020-01-01')).toBe('20200101');
    expect(fecDate('2020-01-01 12:00:00')).toBe('20200101');
    expect(fecPieceDate(null, '2020-01-02')).toBe('20200102');
    expect(fecPieceDate('2020-03-04', '2020-01-02')).toBe('20200304');
  });

  test('partner auxiliary numbers follow the initial and line variants', () => {
    expect(fecInitialPartnerAuxNumber('', 42)).toBe('42');
    expect(fecInitialPartnerAuxNumber(null, 42)).toBe('42');
    expect(fecInitialPartnerAuxNumber('REF|1', 42)).toBe('REF/1');
    expect(fecLinePartnerAuxNumber('asset_receivable', '', 7)).toBe('7');
    expect(fecLinePartnerAuxNumber('asset_receivable', 'R|1', 7)).toBe('R/1');
    expect(fecLinePartnerAuxNumber('liability_payable', null, 7)).toBe('7');
    expect(fecLinePartnerAuxNumber('expense', 'R', 7)).toBe('');
    expect(fecLinePartnerAuxLabel('liability_payable', 'A|B\tC')).toBe('A/B C');
    expect(fecLinePartnerAuxLabel('expense', 'A')).toBe('');
  });

  test('the piece reference falls back to -', () => {
    expect(fecPieceRef(null)).toBe('-');
    expect(fecPieceRef(undefined)).toBe('-');
    expect(fecPieceRef('')).toBe('-');
    expect(fecPieceRef('INV|1')).toBe('INV/1');
    expect(fecPieceRef('INV\t1')).toBe('INV 1');
  });

  test('btrim removes only spaces, tabs, newlines and carriage returns', () => {
    expect(btrimFecChars(' \t\n\rx y\r\n ')).toBe('x y');
    expect(btrimFecChars('\u00a0x\u00a0')).toBe('\u00a0x\u00a0');
  });

  test('the move line label prefers the line name, then partner and move', () => {
    expect(
      fecMoveLineLabel({
        lineName: 'test line',
        accountType: 'expense',
        partnerName: null,
        moveRef: null,
        moveName: 'M',
      }),
    ).toBe('test line');
    expect(
      fecMoveLineLabel({
        lineName: '',
        accountType: 'asset_receivable',
        partnerName: 'partner_a',
        moveRef: 'INV/2020/00001',
        moveName: 'INV/2020/00001',
      }),
    ).toBe('partner_a - INV/2020/00001');
    expect(
      fecMoveLineLabel({
        lineName: '   ',
        accountType: 'expense',
        partnerName: null,
        moveRef: '',
        moveName: 'MISC/1',
      }),
    ).toBe('MISC/1');
    expect(
      fecMoveLineLabel({
        lineName: '\t\n',
        accountType: 'asset_receivable',
        partnerName: null,
        moveRef: null,
        moveName: 'MOVE',
      }),
    ).toBe('MOVE');
    expect(
      fecMoveLineLabel({
        lineName: 'a|b\nc',
        accountType: 'expense',
        partnerName: null,
        moveRef: null,
        moveName: 'M',
      }),
    ).toBe('a/b c');
    expect(
      fecMoveLineLabel({
        lineName: null,
        accountType: 'liability_payable',
        partnerName: 'P',
        moveRef: '',
        moveName: '',
      }),
    ).toBe('P - ');
  });

  test('removeTrailingNewline drops the last CRLF like the wizard', () => {
    expect(removeTrailingNewline(['a\r\n', 'b\r\n'])).toEqual(['a\r\n', 'b']);
    expect(removeTrailingNewline(['a\r\n'])).toEqual(['a']);
    expect(removeTrailingNewline([])).toEqual([]);
    expect(removeTrailingNewline(['abc'])).toEqual(['a']);
  });
});

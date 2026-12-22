import { describe, expect, test } from 'bun:test';

import { BG_DOCUMENT_TYPES, BG_EXEMPTION_REASONS, BG_JOURNAL_DOCUMENT_DEFAULTS } from '../index';

// Source: odoo-old/addons/l10n_bg_ledger/models/account_journal.py:7-26 and
// account_move.py:16-37 (Odoo 20 @ 67611077d3ee). The addon ships no tests, so
// the expected rows below are transcribed from the Python selections.
const ODOO_DOCUMENT_TYPES = [
  ['01', '01 - Invoice'],
  ['02', '02 - Debit notice'],
  ['03', '03 - Credit notice'],
  ['07', '07 - Customs declaration'],
  ['09', '09 - Protocol or another document'],
  ['11', '11 - Invoice - cash account'],
  ['12', '12 - Debit notification - cash account'],
  ['13', '13 - Credit notification - cash account'],
  ['81', '81 - Report for the sales carried out'],
  ['82', '82 - Report for the sales carried out by a special levying procedure'],
  ['91', '91 - Protocol of due tax under Art. 151c, Para 3 of the Act'],
  [
    '93',
    '93 - Protocol of due tax under Art. 151c, Para 7 of the Act with a recipient being a person not applying the special regime',
  ],
  [
    '94',
    '94 - Protocol of due tax under Art. 151c, Para 7 of the Act with a recipient being a person applying the special regime',
  ],
] as const;

const ODOO_EXEMPTION_REASONS = [
  ['01', '01 - A delivery under Part 1 of Appendix 2 of LVAT'],
  ['02', '02 - A delivery under Part 2 of Appendix 2 of LVAT'],
  ['03', '03 - Import under Appendix 3 of VAT act'],
] as const;

function rows(selection: readonly { code: string; label: string }[]): [string, string][] {
  return selection.map((row) => [row.code, row.label]);
}

describe('BG_DOCUMENT_TYPES (account_journal.py:11-26, account_move.py:22-37)', () => {
  test('the 13 selection rows and their order match the Odoo selection', () => {
    expect(rows(BG_DOCUMENT_TYPES)).toEqual(
      ODOO_DOCUMENT_TYPES.map(([code, label]) => [code, label]),
    );
  });

  test('every stored code is unique', () => {
    const codes = BG_DOCUMENT_TYPES.map((row) => row.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toHaveLength(13);
  });

  test('the journal and move selections are the same table', () => {
    // Both Odoo methods return the identical list; the port keeps one table.
    expect(BG_DOCUMENT_TYPES.map((row) => row.code)).toEqual(
      ODOO_DOCUMENT_TYPES.map(([code]) => code),
    );
  });
});

describe('BG_EXEMPTION_REASONS (account_move.py:16-20)', () => {
  test('the three exemption reasons match the Odoo selection', () => {
    expect(rows(BG_EXEMPTION_REASONS)).toEqual(
      ODOO_EXEMPTION_REASONS.map(([code, label]) => [code, label]),
    );
  });
});

describe('BG_JOURNAL_DOCUMENT_DEFAULTS (account_journal.py:7-9)', () => {
  test('customer invoices default to 01, credit notes to 03 and debit notes to 02', () => {
    expect(BG_JOURNAL_DOCUMENT_DEFAULTS).toEqual({
      customerInvoice: '01',
      creditNotes: '03',
      debitNotes: '02',
    });
  });

  test('every default is one of the document type codes', () => {
    const codes = new Set(BG_DOCUMENT_TYPES.map((row) => row.code));
    for (const value of Object.values(BG_JOURNAL_DOCUMENT_DEFAULTS)) {
      expect(codes.has(value)).toBe(true);
    }
  });
});

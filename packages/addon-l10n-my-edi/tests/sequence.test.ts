import { describe, expect, test } from 'bun:test';

import { startingSequence } from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/myinvois_document.py:265-274
// (Odoo 20 @ 67611077d3ee).

const base = {
  journalCode: 'INV',
  issuanceYear: 2025,
  moveType: 'out_invoice' as const,
  isDebitNote: false,
  journalRefundSequence: false,
  journalDebitSequence: false,
};

describe('starting sequence', () => {
  test('invoices use C', () => {
    expect(startingSequence(base)).toBe('CINV/2025/00000');
  });

  test('credit notes use CR when the journal has a refund sequence', () => {
    expect(startingSequence({ ...base, moveType: 'out_refund', journalRefundSequence: true })).toBe(
      'CRINV/2025/00000',
    );
    expect(startingSequence({ ...base, moveType: 'in_refund', journalRefundSequence: true })).toBe(
      'CRINV/2025/00000',
    );
    expect(
      startingSequence({ ...base, moveType: 'out_refund', journalRefundSequence: false }),
    ).toBe('CINV/2025/00000');
  });

  test('debit notes use CD when the journal has a debit sequence', () => {
    expect(startingSequence({ ...base, isDebitNote: true, journalDebitSequence: true })).toBe(
      'CDINV/2025/00000',
    );
    expect(startingSequence({ ...base, isDebitNote: true, journalDebitSequence: false })).toBe(
      'CINV/2025/00000',
    );
    // A refund debit note never uses CR.
    expect(
      startingSequence({
        ...base,
        moveType: 'out_refund',
        isDebitNote: true,
        journalRefundSequence: true,
      }),
    ).toBe('CINV/2025/00000');
  });
});

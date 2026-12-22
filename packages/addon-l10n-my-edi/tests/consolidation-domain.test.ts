import { describe, expect, test } from 'bun:test';

import {
  consolidationCandidateDomain,
  consolidationJournalClauses,
  consolidatedInvoicePartnerDomain,
  isConsolidationEligiblePartner,
  splitConsolidationCandidates,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/myinvois_document.py:1443-1457
// and wizard/myinvois_consolidate_invoice_wizard.py:55-110
// (Odoo 20 @ 67611077d3ee).

describe('consolidation partner eligibility (myinvois_document.py:1443-1457)', () => {
  test('General Public TIN on either field, or no tax information at all', () => {
    expect(isConsolidationEligiblePartner({ vat: 'EI00000000010' })).toBe(true);
    expect(isConsolidationEligiblePartner({ malaysianTin: 'EI00000000010' })).toBe(true);
    expect(isConsolidationEligiblePartner({})).toBe(true);
    expect(isConsolidationEligiblePartner({ vat: 'C1' })).toBe(false);
    expect(isConsolidationEligiblePartner({ identificationNumber: '202001234567' })).toBe(false);
  });

  test('the domain is the canonical prefix form of the same filter', () => {
    expect(consolidatedInvoicePartnerDomain()).toEqual([
      'commercial_partner_id',
      'any',
      [
        '|',
        '|',
        ['vat', '=', 'EI00000000010'],
        ['l10n_my_edi_malaysian_tin', '=', 'EI00000000010'],
        '&',
        '&',
        ['l10n_my_identification_number', '=', false],
        ['vat', '=', false],
        ['l10n_my_edi_malaysian_tin', '=', false],
      ],
    ]);
  });
});

describe('consolidation candidate domain (myinvois_consolidate_invoice_wizard.py:55-110)', () => {
  test('no journal adds no journal clauses', () => {
    expect(consolidationJournalClauses({})).toEqual([]);
  });

  test('sale and purchase journals restrict the move types', () => {
    expect(consolidationJournalClauses({ journalId: 5, journalType: 'sale' })).toEqual([
      'journal_id',
      '=',
      5,
      'move_type',
      'in',
      ['out_invoice', 'out_refund'],
    ]);
    expect(consolidationJournalClauses({ journalId: 5, journalType: 'purchase' })).toEqual([
      'journal_id',
      '=',
      5,
      'move_type',
      'in',
      ['in_invoice', 'in_refund'],
    ]);
    expect(consolidationJournalClauses({ journalId: 5, journalType: 'bank' })).toEqual([
      'journal_id',
      '=',
      5,
    ]);
  });

  test('the full domain combines period, documents, journal and partner', () => {
    expect(consolidationCandidateDomain({ dateFrom: '2025-07-01', dateTo: '2025-07-31' })).toEqual([
      'state',
      '=',
      'posted',
      'date',
      '>=',
      '2025-07-01',
      'date',
      '<=',
      '2025-07-31',
      '|',
      ['l10n_my_edi_document_ids', '=', false],
      ['l10n_my_edi_document_ids', 'not any', [['myinvois_state', '!=', 'cancelled']]],
      ...consolidatedInvoicePartnerDomain(),
    ]);
  });

  test('candidates are split in invoices, credit notes, refunds and debit notes', () => {
    const moves = [
      { id: 1, moveType: 'out_invoice' as const },
      { id: 2, moveType: 'out_invoice' as const, debitOriginId: 1 },
      { id: 3, moveType: 'out_refund' as const },
      { id: 4, moveType: 'out_refund' as const, isRefund: true },
      { id: 5, moveType: 'in_invoice' as const },
      { id: 6, moveType: 'in_refund' as const },
    ];
    const withDebit = splitConsolidationCandidates(moves, true);
    expect(withDebit.invoices.map((move) => move.id)).toEqual([1, 5]);
    expect(withDebit.creditNotes.map((move) => move.id)).toEqual([3, 6]);
    expect(withDebit.refunds.map((move) => move.id)).toEqual([4]);
    expect(withDebit.debitNotes.map((move) => move.id)).toEqual([2]);

    const withoutDebit = splitConsolidationCandidates(moves, false);
    expect(withoutDebit.invoices.map((move) => move.id)).toEqual([1, 2, 5]);
    expect(withoutDebit.debitNotes).toEqual([]);
  });
});

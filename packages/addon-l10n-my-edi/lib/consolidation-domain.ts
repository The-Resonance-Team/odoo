// Pure domain builders for the MyInvois consolidation wizard.
// Sources:
//   odoo-old/addons/l10n_my_edi/models/myinvois_document.py
//   odoo-old/addons/l10n_my_edi/wizard/myinvois_consolidate_invoice_wizard.py
// The ORM domain engine and search stay in the caller; these arrays use the
// canonical prefix notation (implicit AND between terms).

import { GENERAL_PUBLIC_TIN } from './consolidation';

export interface ConsolidationPartner {
  readonly vat?: string | null;
  readonly malaysianTin?: string | null;
  readonly identificationNumber?: string | null;
}

/**
 * The partner filter of `_myinvois_get_consolidated_invoice_partner_domain`
 * (myinvois_document.py:1443-1457) evaluated on the commercial partner: General
 * Public TIN, or no identification number, VAT and Malaysian TIN at all.
 */
export function isConsolidationEligiblePartner(partner: ConsolidationPartner): boolean {
  return (
    partner.vat === GENERAL_PUBLIC_TIN ||
    partner.malaysianTin === GENERAL_PUBLIC_TIN ||
    (!partner.identificationNumber && !partner.vat && !partner.malaysianTin)
  );
}

/** The same filter as an Odoo domain (myinvois_document.py:1443-1457). */
export function consolidatedInvoicePartnerDomain(): readonly unknown[] {
  return [
    'commercial_partner_id',
    'any',
    [
      '|',
      '|',
      ['vat', '=', GENERAL_PUBLIC_TIN],
      ['l10n_my_edi_malaysian_tin', '=', GENERAL_PUBLIC_TIN],
      '&',
      '&',
      ['l10n_my_identification_number', '=', false],
      ['vat', '=', false],
      ['l10n_my_edi_malaysian_tin', '=', false],
    ],
  ];
}

/** Journal filters of the consolidation wizard's domain (myinvois_consolidate_invoice_wizard.py:70-78). */
export function consolidationJournalClauses(input: {
  readonly journalId?: number | null;
  readonly journalType?: string | null;
}): readonly unknown[] {
  if (!input.journalId) {
    return [];
  }
  const clauses: unknown[] = ['journal_id', '=', input.journalId];
  if (input.journalType === 'sale') {
    clauses.push('move_type', 'in', ['out_invoice', 'out_refund']);
  } else if (input.journalType === 'purchase') {
    clauses.push('move_type', 'in', ['in_invoice', 'in_refund']);
  }
  return clauses;
}

/**
 * The candidate domain of `_get_myinvois_document_vals`
 * (myinvois_consolidate_invoice_wizard.py:63-79): posted moves in the period
 * that have no document or only cancelled ones, restricted to eligible
 * partners and optionally to one journal.
 */
export function consolidationCandidateDomain(input: {
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly journalId?: number | null;
  readonly journalType?: string | null;
}): readonly unknown[] {
  return [
    'state',
    '=',
    'posted',
    'date',
    '>=',
    input.dateFrom,
    'date',
    '<=',
    input.dateTo,
    '|',
    ['l10n_my_edi_document_ids', '=', false],
    ['l10n_my_edi_document_ids', 'not any', [['myinvois_state', '!=', 'cancelled']]],
    ...consolidationJournalClauses(input),
    ...consolidatedInvoicePartnerDomain(),
  ];
}

export interface ConsolidationMove {
  readonly id: number;
  readonly moveType: 'out_invoice' | 'out_refund' | 'in_invoice' | 'in_refund';
  readonly debitOriginId?: number | null;
  readonly isRefund?: boolean;
}

/** The four candidate buckets of `_get_myinvois_document_vals` (myinvois_consolidate_invoice_wizard.py:80-110). */
export function splitConsolidationCandidates(
  moves: readonly ConsolidationMove[],
  usesDebitNote: boolean,
): {
  readonly invoices: ConsolidationMove[];
  readonly creditNotes: ConsolidationMove[];
  readonly refunds: ConsolidationMove[];
  readonly debitNotes: ConsolidationMove[];
} {
  const isNote = (move: ConsolidationMove) =>
    move.moveType === 'out_refund' || move.moveType === 'in_refund';
  return {
    invoices: moves.filter(
      (move) =>
        (move.moveType === 'out_invoice' || move.moveType === 'in_invoice') &&
        (!usesDebitNote || !move.debitOriginId),
    ),
    creditNotes: moves.filter((move) => isNote(move) && !move.isRefund),
    refunds: moves.filter((move) => isNote(move) && move.isRefund),
    debitNotes: moves.filter(
      (move) =>
        (move.moveType === 'out_invoice' || move.moveType === 'in_invoice') &&
        usesDebitNote &&
        move.debitOriginId,
    ),
  };
}

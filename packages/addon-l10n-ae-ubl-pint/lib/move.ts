// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_move.py
//   _l10n_ae_get_uuid                    :45-50
//   _l10n_ae_is_sent_by_peppol           :52-60
//   _compute_l10n_ae_transaction_type_ids:62-79 (see transaction-type.ts)
//   _l10n_ae_is_foreign_fiscal_position  :81-88
//   _l10n_ae_has_transaction_type        :90-93 (see transaction-type.ts)
//   _l10n_ae_get_predefined_buyer_endpoint :95-120
//   _compute_l10n_ae_invoice_type        :122-138
//   _l10n_ae_pint_get_errors             :156-206
//   _l10n_ae_is_credit_note              :208-211
//   _l10n_ae_get_preceding_invoices      :213-221
//   l10n_ae_get_payment_means_details    :223-231
//
// Moves are plain values; an unset field is null like Odoo False.

import type { AeError } from './errors';
import { hasAeTransactionType } from './transaction-type';

export interface AeInvoiceTypeInput {
  readonly isPurchaseDocument: boolean;
  readonly journalIsSelfBilling?: boolean | null;
  readonly state?: string | null;
  /** The type already on the move, if any. */
  readonly currentInvoiceType?: string | false | null;
  readonly countryCode?: string | null;
  readonly commercialPartnerIsCompany: boolean;
}

/**
 * _compute_l10n_ae_invoice_type (account_move.py:122-138): a self-billed
 * purchase document has none (always 389/261); a posted document keeps its
 * type (it only gets one when it has none); a non-AE document has none;
 * otherwise a tax invoice for a company buyer and a simplified one for an
 * individual.
 */
export function computeAeInvoiceType(input: AeInvoiceTypeInput): string | false {
  if (input.isPurchaseDocument && input.journalIsSelfBilling) {
    return false;
  }
  if (input.state !== 'draft' && input.currentInvoiceType) {
    return input.currentInvoiceType;
  }
  if (input.countryCode !== 'AE') {
    return false;
  }
  return input.commercialPartnerIsCompany ? 'tax' : 'simplified';
}

/** _l10n_ae_is_credit_note (account_move.py:208-211), self-billed ones included. */
export function isAeCreditNote(input: {
  readonly moveType?: string | null;
  readonly journalIsSelfBilling?: boolean | null;
}): boolean {
  return (
    input.moveType === 'out_refund' ||
    (input.moveType === 'in_refund' && Boolean(input.journalIsSelfBilling))
  );
}

/** _l10n_ae_is_sent_by_peppol (account_move.py:52-60): not a simplified AE sale document. */
export function isAeSentByPeppol(input: {
  readonly countryCode?: string | null;
  readonly moveType?: string | null;
  readonly invoiceType?: string | null;
}): boolean {
  return !(
    input.countryCode === 'AE' &&
    (input.moveType === 'out_invoice' || input.moveType === 'out_refund') &&
    input.invoiceType === 'simplified'
  );
}

export interface AeFiscalPosition {
  readonly countryCode?: string | null;
  readonly countryGroupCountryCodes?: readonly string[];
}

/**
 * _l10n_ae_is_foreign_fiscal_position (account_move.py:81-88): a fiscal
 * position is set and is not for the United Arab Emirates, neither directly
 * nor through its country group.
 */
export function isAeForeignFiscalPosition(
  fiscalPosition: AeFiscalPosition | null | undefined,
): boolean {
  if (!fiscalPosition) {
    return false;
  }
  if (fiscalPosition.countryCode === 'AE') {
    return false;
  }
  return !(fiscalPosition.countryGroupCountryCodes ?? []).includes('AE');
}

export interface AePredefinedBuyerEndpointInput {
  readonly isSaleDocument: boolean;
  readonly transactionTypeCodes?: readonly string[];
  readonly buyerPeppolVerificationState?: string | null;
}

/**
 * _l10n_ae_get_predefined_buyer_endpoint (account_move.py:95-120): the
 * predefined endpoint (scheme 0235) replacing the buyer's own on a sale
 * document, or null to keep it. Deemed Supply always routes to 9900000097; a
 * buyer verified on Peppol keeps its endpoint; Exports to a buyer not on
 * Peppol route to 9900000099, any other not-on-Peppol buyer to 9900000098.
 */
export function getAePredefinedBuyerEndpoint(input: AePredefinedBuyerEndpointInput): string | null {
  if (!input.isSaleDocument) {
    return null;
  }
  if (hasAeTransactionType(input.transactionTypeCodes, '01000000')) {
    return '9900000097';
  }
  if (input.buyerPeppolVerificationState === 'valid') {
    return null;
  }
  if (hasAeTransactionType(input.transactionTypeCodes, '00000001')) {
    return '9900000099';
  }
  return '9900000098';
}

/** A UNCL4461 payment means code and its name. */
export type AePaymentMeans = readonly [code: number, name: string];

/**
 * l10n_ae_get_payment_means_details (account_move.py:223-231): cash is 10,
 * a bank journal or a partner bank is 30 (credit transfer), otherwise 1
 * (instrument not defined). Cards are unsupported.
 */
export function getAePaymentMeansDetails(input: {
  readonly journalType?: string | null;
  readonly hasPartnerBank?: boolean | null;
}): AePaymentMeans {
  if (input.journalType === 'cash') {
    return [10, 'In cash'];
  }
  if (input.journalType === 'bank' || input.hasPartnerBank) {
    return [30, 'Credit transfer'];
  }
  return [1, 'Instrument not defined'];
}

export interface AeNamedMove {
  readonly moveType?: string | null;
  readonly name?: string | null;
}

export interface AePrecedingInvoicesInput {
  readonly moveType?: string | null;
  readonly reconciledInvoices?: readonly AeNamedMove[];
  readonly reversedEntry?: AeNamedMove | null;
}

/**
 * _l10n_ae_get_preceding_invoices (account_move.py:213-221): the named
 * invoices of the opposite type (out_invoice for a refund, in_invoice
 * otherwise) among the reconciled ones, else the reversed entry.
 */
export function getAePrecedingInvoices(input: AePrecedingInvoicesInput): AeNamedMove[] {
  const invoiceType = input.moveType === 'out_refund' ? 'out_invoice' : 'in_invoice';
  const namedInvoices = (moves: readonly AeNamedMove[]): AeNamedMove[] =>
    moves.filter(
      (move) => move.moveType === invoiceType && Boolean(move.name) && move.name !== '/',
    );
  const reconciled = namedInvoices(input.reconciledInvoices ?? []);
  if (reconciled.length) {
    return reconciled;
  }
  return namedInvoices(input.reversedEntry ? [input.reversedEntry] : []);
}

/**
 * _l10n_ae_get_uuid (account_move.py:45-50): the document UUID (BTAE-07),
 * generated on first export and then kept. Odoo writes it on the record; the
 * write stays the caller's.
 */
export function getAeUuid(
  existing: string | null | undefined,
  generate: () => string = () => crypto.randomUUID(),
): string {
  return existing || generate();
}

export interface AeMoveErrorInput {
  readonly transactionTypeCodes?: readonly string[];
  readonly beneficiaryId?: string | null;
  readonly principalId?: string | null;
  /** `invoice_payment_term_id.l10n_ae_billing_frequency`. */
  readonly billingFrequency?: string | null;
  /** `is_html_empty(move.narration)`, the HTML decision stays the caller's. */
  readonly narrationIsEmpty: boolean;
  readonly moveType?: string | null;
  readonly journalIsSelfBilling?: boolean | null;
  readonly creditNoteReason?: string | null;
  readonly hasPrecedingInvoices: boolean;
}

/**
 * _l10n_ae_pint_get_errors (account_move.py:156-206): the PINT AE rules on
 * the invoice's own data:
 * - ibr-007-ae: a Free Trade Zone supply needs a Beneficiary ID (BTAE-01);
 * - ibr-137-ae: a Disclosed Agent Billing needs a Principal ID (BTAE-14);
 * - ibr-160-ae: an "Others" billing frequency is described in the note;
 * - ibr-158-ae: a credit note needs a reason code (BTAE-03);
 * - ibr-055-ae: a credit note references its invoice unless Volume Discount.
 */
export function getAeMoveErrors(input: AeMoveErrorInput): AeError[] {
  const errors: AeError[] = [];
  if (hasAeTransactionType(input.transactionTypeCodes, '10000000') && !input.beneficiaryId) {
    errors.push({
      message: 'Invoice(s) for a Free Trade Zone supply should have their Beneficiary ID set.',
      errorCode: 'l10n_ae_pint_move_beneficiary_id_missing',
      level: 'danger',
    });
  }
  if (hasAeTransactionType(input.transactionTypeCodes, '00000100') && !input.principalId) {
    errors.push({
      message:
        'Invoice(s) for a Disclosed Agent Billing supply should have their Principal ID set.',
      errorCode: 'l10n_ae_pint_move_principal_id_missing',
      level: 'danger',
    });
  }
  if (input.billingFrequency === 'OTH' && input.narrationIsEmpty) {
    errors.push({
      message:
        'Invoice(s) with an "Others" billing frequency should describe it in their Terms & Conditions.',
      errorCode: 'l10n_ae_pint_move_billing_frequency_note_missing',
      level: 'danger',
    });
  }
  if (isAeCreditNote(input)) {
    if (!input.creditNoteReason) {
      errors.push({
        message: 'Credit note(s) should have their Credit Note Reason set.',
        errorCode: 'l10n_ae_pint_move_credit_note_reason_missing',
        level: 'danger',
      });
    }
    if (input.creditNoteReason !== 'VD' && !input.hasPrecedingInvoices) {
      errors.push({
        message:
          'Credit note(s) should be linked to an invoice. Set the invoice in "Reversal Of" (Other Info tab > FTA)',
        errorCode: 'l10n_ae_pint_move_preceding_invoice_missing',
        level: 'danger',
      });
    }
  }
  return errors;
}

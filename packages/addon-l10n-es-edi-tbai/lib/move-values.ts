// TicketBAI journal-entry values: invoice classification, origin, rate,
// delivery date and the credit-note/refunded values.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/account_move.py:280-318 and
// odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:438-451.

import { tbaiSeqFromName } from './sequence';

/** Simplified invoice types (account_move.py:260-264): F2 and R5. */
export function isSimplifiedInvoiceType(invoiceType: string | null | undefined): boolean {
  return invoiceType === 'F2' || invoiceType === 'R5';
}

/** `origin` (account_move.py:293): the origin truncated to 250 chars, or `manual`. */
export function invoiceOrigin(invoiceOriginValue: string | null | undefined): string {
  return invoiceOriginValue ? invoiceOriginValue.slice(0, 250) : 'manual';
}

/** `rate` (account_move.py:291): `abs(amount_total / amount_total_signed)`, 1 without a total. */
export function invoiceRate(input: { amountTotal: number; amountTotalSigned: number }): number {
  return input.amountTotal ? Math.abs(input.amountTotal / input.amountTotalSigned) : 1;
}

/**
 * `delivery_date` (account_move.py:260): kept when set. Odoo compares the Date
 * field with `fields.Datetime.today()`; a Python date is never equal to a
 * datetime, so the comparison is always unequal and any set date is kept.
 */
export function deliveryDateValue(deliveryDate: Date | null): Date | null {
  return deliveryDate;
}

/** The refund source values of `_l10n_es_tbai_get_credit_note_values` (account_move.py:309-318). */
export interface TbaiCreditNoteValues {
  readonly isRefund: boolean;
  readonly refundReason: string | null;
  readonly refundedDoc: { readonly name: string } | null;
  readonly refundedDocInvoiceDate: Date | null;
  readonly refundedName: string | null;
}

export function getCreditNoteValues(input: {
  moveType: string;
  invoiceType: string | null;
  reversedEntry: {
    readonly name: string;
    readonly invoiceDate: Date | null;
    readonly postDocument: { readonly name: string } | null;
  } | null;
  originalInvoiceCredited: string | null;
  originalInvoiceDate: Date | null;
}): TbaiCreditNoteValues {
  const reversedEntry = input.reversedEntry;
  return {
    isRefund: input.moveType === 'out_refund',
    refundReason: input.invoiceType,
    refundedDoc: reversedEntry?.postDocument ?? null,
    refundedDocInvoiceDate: reversedEntry ? reversedEntry.invoiceDate : input.originalInvoiceDate,
    refundedName: reversedEntry ? reversedEntry.name : input.originalInvoiceCredited,
  };
}

/** `_get_refunded_values` (l10n_es_edi_tbai_document.py:438-451). */
export function getRefundedValues(input: {
  isRefund: boolean;
  refundedDoc: { readonly name: string } | null;
  refundedName: string | null;
  refundedDate: Date | null;
  seqLength?: number;
  isTestEnv?: boolean;
}): {
  refundedSerie?: string;
  refundedNum?: string;
  refundedDate?: Date | null;
} {
  if (!input.isRefund) return {};
  const [sequence, number] = input.refundedDoc
    ? tbaiSeqFromName({
        name: input.refundedDoc.name,
        seqLength: input.seqLength,
        isTestEnv: input.isTestEnv,
      })
    : tbaiSeqFromName({
        name: input.refundedName!,
        seqLength: input.seqLength,
        isTestEnv: input.isTestEnv,
      });
  return { refundedSerie: sequence, refundedNum: number, refundedDate: input.refundedDate };
}

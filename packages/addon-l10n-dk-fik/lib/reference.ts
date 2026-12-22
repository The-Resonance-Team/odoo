// FIK payment references, ported from l10n_dk_fik/models/account_move.py.
//
// Source: odoo-old/addons/l10n_dk_fik/models/account_move.py (Odoo 20 @
// 67611077d3ee). Recordsets, ORM fields, the reference dispatch in account
// and translations stay in the caller.

import { luhnCheckDigit } from './luhn';
import { FIK_REFERENCE_MODELS, type FikReferenceModel } from './models';

/** The values `_get_invoice_reference_dk_fik` reads (account_move.py:11-28). */
export interface FikInvoiceReferenceInput {
  /** `account.move.name`; null is Odoo's unset Char. */
  readonly invoiceName?: string | null;
  /** `account.move.id`, used when the name has no digits (account_move.py:13). */
  readonly moveId: number;
  /** `journal_id.l10n_dk_fik_creditor_number` (account_move.py:26). */
  readonly creditorNumber: string;
}

/** `ValidationError` of a too-long invoice number (account_move.py:14-23). */
export class FikReferenceError extends Error {
  readonly code = 'too_many_digits';
  readonly prefix: '71' | '75';
  readonly invoice: string | null;
  readonly maxDigits: number;

  constructor(prefix: '71' | '75', invoice: string | null, maxDigits: number) {
    super(
      `FIK ${prefix} reference cannot be generated: invoice number '${invoice ?? 'False'}' has more than ${maxDigits} digits.`,
    );
    this.name = 'FikReferenceError';
    this.prefix = prefix;
    this.invoice = invoice;
    this.maxDigits = maxDigits;
  }
}

/**
 * `_get_invoice_reference_dk_fik` (account_move.py:11-28) for one move: the
 * digits of the invoice name (or the record id when there are none), zero
 * filled to the model width, a Luhn check digit, and the creditor number:
 * `+<prefix><payment id><check digit>+<creditor number><`.
 * Throws FikReferenceError where Odoo raises ValidationError.
 */
export function fikInvoiceReference(
  model: FikReferenceModel,
  input: FikInvoiceReferenceInput,
): string {
  const { prefix, maxDigits } = FIK_REFERENCE_MODELS[model];
  const invoiceDigits = (input.invoiceName ?? '').replace(/\D/g, '') || String(input.moveId);
  if (invoiceDigits.length > maxDigits) {
    throw new FikReferenceError(prefix, input.invoiceName ?? null, maxDigits);
  }
  const paymentId = invoiceDigits.padStart(maxDigits, '0');
  const checkDigit = luhnCheckDigit(paymentId);
  return `+${prefix}<${paymentId}${checkDigit}+${input.creditorNumber}<`;
}

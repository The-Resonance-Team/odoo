// The pure checks of account.move._l10n_ke_validate_move
// (l10n_ke_edi_tremol/models/account_move.py:69-109). The ORM recordset
// traversal and the UserError raise are left to the ledger; this module
// decides the errors for plain values.

/** One `account.tax` value the validation reads. */
export interface KeTaxForValidation {
  /** `account.tax.amount`, in percent. */
  readonly amount: number;
  /** `account.tax.l10n_ke_item_code_id` is set. */
  readonly hasItemCode: boolean;
}

/** One `account.move.line` value the validation reads. */
export interface KeLineForValidation {
  /** `line.name`, interpolated in the error messages. */
  readonly name: string;
  readonly displayType: string;
  /** `line.tax_ids`, in order. */
  readonly taxes: readonly KeTaxForValidation[];
}

/** One `account.move` value the validation reads. */
export interface KeMoveForValidation {
  readonly name: string;
  readonly countryCode: string | null;
  /** `company_id.currency_id` is KES (`base.KES`). */
  readonly companyCurrencyIsKes: boolean;
  readonly state: string;
  readonly moveType: string;
  readonly cuInvoiceNumber: string | null;
  readonly cuSerialNumber: string | null;
  readonly cuQrCode: string | null;
  readonly cuDatetime: string | Date | null;
  /** `reversed_entry_id.l10n_ke_cu_invoice_number`, null without a reversed entry. */
  readonly reversedEntryCuInvoiceNumber: string | null;
  /** `invoice_line_ids`. */
  readonly lines: readonly KeLineForValidation[];
}

/** One `(move.name, move_errors)` tuple of the Odoo return value. */
export interface KeMoveValidationError {
  readonly moveName: string;
  readonly errors: readonly string[];
}

export const KE_VALIDATION_MESSAGES = {
  notKenyan: 'This invoice is not a Kenyan invoice and therefore can not be sent to the device.',
  notKes:
    "This invoice's company currency is not in Kenyan Shillings, conversion to KES is not possible.",
  notPosted: 'This invoice/credit note has not been posted. Please confirm it to continue.',
  wrongType: 'The document being sent should be an invoice or credit note.',
  alreadySent:
    'The document already has details related to the fiscal device. Please make sure that the invoice has not already been sent.',
  creditNoteReference:
    'This credit note must reference the previous invoice, and this previous invoice must have already been submitted.',
} as const;

/** `_l10n_ke_validate_move` (account_move.py:69-109), one entry per invalid move. */
export function validateKeMove(moves: readonly KeMoveForValidation[]): KeMoveValidationError[] {
  const errors: KeMoveValidationError[] = [];
  for (const move of moves) {
    const moveErrors: string[] = [];
    if (move.countryCode !== 'KE') moveErrors.push(KE_VALIDATION_MESSAGES.notKenyan);
    if (!move.companyCurrencyIsKes) moveErrors.push(KE_VALIDATION_MESSAGES.notKes);
    if (move.state !== 'posted') moveErrors.push(KE_VALIDATION_MESSAGES.notPosted);
    if (move.moveType !== 'out_refund' && move.moveType !== 'out_invoice') {
      moveErrors.push(KE_VALIDATION_MESSAGES.wrongType);
    }
    if (move.cuInvoiceNumber || move.cuSerialNumber || move.cuQrCode || move.cuDatetime) {
      moveErrors.push(KE_VALIDATION_MESSAGES.alreadySent);
    }
    if (move.moveType === 'out_refund' && !move.reversedEntryCuInvoiceNumber) {
      moveErrors.push(KE_VALIDATION_MESSAGES.creditNoteReference);
    }

    for (const line of move.lines) {
      if (line.displayType !== 'product') continue;
      const vatTaxes = line.taxes.filter(
        (tax) => tax.amount === 16 || tax.amount === 8 || tax.amount === 0,
      );
      if (vatTaxes.length !== 1) {
        moveErrors.push(`On line ${line.name}, you must select one and only one VAT tax.`);
      } else if (vatTaxes[0].amount === 0 && !line.taxes[0]?.hasItemCode) {
        // Odoo checks tax_ids[0], the first tax of all, not the first VAT tax
        // (account_move.py:103).
        moveErrors.push(
          `On line ${line.name}, a tax with a KRA item code must be selected, since the tax is 0% or exempt.`,
        );
      }
    }

    if (moveErrors.length > 0) errors.push({ moveName: move.name, errors: moveErrors });
  }
  return errors;
}

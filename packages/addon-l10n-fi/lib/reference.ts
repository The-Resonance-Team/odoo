/**
 * Finnish payment references ported from l10n_fi account.move
 * (odoo-old @67611077d3ee, addons/l10n_fi/models/account_move.py).
 *
 * The Odoo methods are pure string/number transforms on invoice names and
 * partner ids, so they are ported as plain functions. Python's arbitrary
 * precision integers are replaced by BigInt where a modulo is taken on a long
 * digit string; every other step keeps Odoo's exact arithmetic.
 */
import { FiError } from './errors';

/**
 * Port of number2numeric (account_move.py:13-27): strip every non-digit, then
 * pad to at least 3 digits with '11' or truncate to 19.
 *
 * Odoo raises UserError when no digit remains.
 */
export function number2numeric(number: string): string {
  let invoiceNumber = number.replace(/\D/g, '');
  if (invoiceNumber === '') {
    throw new FiError(
      'invoice_number_without_digits',
      'Invoice number must contain numeric characters',
    );
  }
  if (invoiceNumber.length < 3) {
    invoiceNumber = ('11' + invoiceNumber).slice(-3);
  } else if (invoiceNumber.length > 19) {
    invoiceNumber = invoiceNumber.slice(0, 19);
  }
  return invoiceNumber;
}

/**
 * Port of get_finnish_check_digit (account_move.py:29-37): multiply digits
 * from the end with 7, 3, 1 and return the complement to the next decade
 * (10 is written 0).
 *
 * Non-digit input raises in Odoo (int(val) ValueError); this port fails closed
 * with an FiError instead.
 */
export function getFinnishCheckDigit(baseNumber: string): string {
  let total = 0;
  const weights = [7, 3, 1] as const;
  for (let idx = 0; idx < baseNumber.length; idx += 1) {
    const val = baseNumber[baseNumber.length - 1 - idx] as string;
    if (val < '0' || val > '9') {
      throw new FiError('invalid_check_digit_base', `base number is not numeric: ${baseNumber}`);
    }
    total += (weights[idx % 3] as number) * Number(val);
  }
  return String((10 - (total % 10)) % 10);
}

/**
 * Port of get_rf_check_digits (account_move.py:39-49): ISO 11649 creditor
 * reference check digits, 98 - (base + 'RF00' converted to digits) mod 97,
 * left-padded to two digits.
 *
 * Letters convert to ord(x) - 55 (A=10 ... Z=35). BigInt keeps the modulo exact
 * where a JS number would lose precision on the 20+ digit value.
 */
export function getRfCheckDigits(baseNumber: string): string {
  const checkBase = baseNumber + 'RF00';
  let digits = '';
  for (const x of checkBase) {
    digits += x >= '0' && x <= '9' ? x : String(x.charCodeAt(0) - 55);
  }
  const remainder = BigInt(digits) % 97n;
  return String(98n - remainder).padStart(2, '0');
}

/**
 * Port of compute_payment_reference_finnish (account_move.py:51-59): Finnish
 * standard reference, base number plus its check digit.
 */
export function computePaymentReferenceFinnish(number: string): string {
  const invoiceNumber = number2numeric(number);
  return invoiceNumber + getFinnishCheckDigit(invoiceNumber);
}

/**
 * Port of compute_payment_reference_finnish_rf (account_move.py:61-72):
 * Finnish creditor reference, 'RF' + RF check digits + the standard reference.
 */
export function computePaymentReferenceFinnishRf(number: string): string {
  let invoiceNumber = number2numeric(number);
  invoiceNumber += getFinnishCheckDigit(invoiceNumber);
  return 'RF' + getRfCheckDigits(invoiceNumber) + invoiceNumber;
}

/** The two selection values account_journal.py adds to invoice_reference_model. */
export const FI_INVOICE_REFERENCE_MODELS = [
  { value: 'fi', label: 'Finnish Standard Reference (2024000068)' },
  { value: 'fi_rf', label: 'Finnish Creditor Reference (RF) (RF952024000071)' },
] as const;

export type FiInvoiceReferenceModel = (typeof FI_INVOICE_REFERENCE_MODELS)[number]['value'];

/** Which number the reference is built from: the invoice name or the partner id. */
export type FiInvoiceReferenceType = 'invoice' | 'partner';

/**
 * Port of the selection_add ondelete fallback (account_journal.py:9-14): when
 * 'fi' or 'fi_rf' is removed from the selection, the journal falls back to
 * 'odoo'. Other models return null (no fallback is declared for them).
 */
export function fiInvoiceReferenceModelOnDelete(model: string): 'odoo' | null {
  return model === 'fi' || model === 'fi_rf' ? 'odoo' : null;
}

/** Inputs of one _get_invoice_reference_{model}_{type} call (account_move.py:74-88). */
export interface FiInvoiceReferenceInput {
  readonly model: FiInvoiceReferenceModel;
  readonly type: FiInvoiceReferenceType;
  /** account.move.name, used when type is 'invoice'. */
  readonly invoiceName: string;
  /** res.partner id, stringified by Odoo when type is 'partner'. */
  readonly partnerId: string | number | bigint;
}

/**
 * Port of the four _get_invoice_reference_{fi,fi_rf}_{invoice,partner}
 * dispatchers (account_move.py:74-88): pick the source number, then the
 * standard or RF computation.
 */
export function fiInvoiceReference(input: FiInvoiceReferenceInput): string {
  const source = input.type === 'invoice' ? input.invoiceName : String(input.partnerId);
  return input.model === 'fi_rf'
    ? computePaymentReferenceFinnishRf(source)
    : computePaymentReferenceFinnish(source);
}

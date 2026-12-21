// Pure port of the Swiss payment reference (QRR/SCOR) behavior.
// Sources: odoo-old/addons/l10n_ch/models/account_invoice.py (:9, :45-68,
// :85-101), odoo-old/addons/l10n_ch/models/account_payment.py (:14-36),
// odoo-old/addons/l10n_ch/models/account_journal.py (:7-23) and
// odoo-old/odoo/tools/business_data.py (mod10r :88-98).
// Plain strings only: no ORM, recordsets or database.

import { mod10r } from './mod10r';

/** Length of a QRR reference including its check digit (account_invoice.py:9). */
export const QRR_NUMBER_LENGTH = 27;

/** The Swiss invoice reference model added to account.journal (account_journal.py:10-12). */
export const SWISS_INVOICE_REFERENCE_MODEL = {
  value: 'ch',
  label: 'Switzerland (12 34560 00103 88500 1000 19188)',
} as const;

// Python's str.zfill keeps a leading sign in front of the padding.
function zfill(value: string, width: number): string {
  const sign = value.startsWith('+') || value.startsWith('-') ? value[0] : '';
  const body = sign ? value.slice(1) : value;
  return sign + body.padStart(width, '0');
}

/**
 * Build a QRR reference from an invoice reference
 * (_compute_qrr_number, account_invoice.py:61-68).
 *
 * Only the last 26 characters are kept, left-padded with zeros to 26, then the
 * mod10r check digit is appended.
 */
export function computeQrrNumber(invoiceRef: string): string {
  const payloadLength = QRR_NUMBER_LENGTH - 1;
  const extra = invoiceRef.length - payloadLength;
  const kept = extra > 0 ? invoiceRef.slice(extra) : invoiceRef;
  return mod10r(zfill(kept, payloadLength));
}

/**
 * The QRR reference of an invoice (get_l10n_ch_qrr_number, account_invoice.py:45-59).
 *
 * Odoo returns False unless the bank account has a QR-IBAN and the invoice has
 * a name; the digits of the name are used. The name digits are extracted with
 * ASCII 0-9 (Python's \\d also matches other scripts' digits).
 */
export function getQrrNumber(input: {
  readonly qrIban?: string | null;
  readonly name?: string | null;
}): string | null {
  if (!input.qrIban || !input.name) return null;
  return computeQrrNumber(input.name.replace(/[^0-9]/g, ''));
}

/**
 * Space a QRR reference by blocks of five from right to left
 * (space_qrr_reference, account_invoice.py:85-95).
 *
 * Odoo appends a space after every block, so the result ends with a space.
 */
export function spaceQrrReference(qrrRef: string): string {
  let spaced = '';
  let index = qrrRef.length;
  while (index > 0) {
    spaced = qrrRef.slice(Math.max(index - 5, 0), index) + ' ' + spaced;
    index -= 5;
  }
  return spaced;
}

/**
 * Space a SCOR reference by blocks of four from left to right
 * (space_scor_reference, account_invoice.py:97-101). No trailing space.
 */
export function spaceScorReference(iso11649Ref: string): string {
  const chunks: string[] = [];
  for (let index = 0; index < iso11649Ref.length; index += 4) {
    chunks.push(iso11649Ref.slice(index, index + 4));
  }
  return chunks.join(' ');
}

/**
 * Whether a payment reference is a valid Swiss reference
 * (_l10n_ch_reference_is_valid, account_payment.py:24-36).
 *
 * Spaces are ignored; the remainder must be 2 to 27 digits and end with the
 * mod10r check digit of the preceding digits. Odoo's regex uses \\d (Unicode
 * digits); this port accepts ASCII 0-9.
 */
export function isSwissPaymentReferenceValid(paymentReference?: string | null): boolean {
  if (!paymentReference) return false;
  const reference = paymentReference.split(' ').join('');
  if (!/^[0-9]{2,27}$/.test(reference)) return false;
  return reference === mod10r(reference.slice(0, -1));
}

/** The warning Odoo computes for an outbound payment to a QR-IBAN (account_payment.py:14-22). */
export const SWISS_PAYMENT_REFERENCE_WARNING =
  'Please fill in a correct QRR reference in the payment reference. The banks will refuse your payment file otherwise.';

/**
 * The reference warning (_compute_l10n_ch_reference_warning_msg,
 * account_payment.py:14-22): only outbound payments to CH/LI partners that
 * pay into a QR-IBAN are checked; anything else has no warning (null).
 */
export function paymentReferenceWarning(input: {
  readonly paymentType?: string | null;
  readonly partnerCountryCode?: string | null;
  readonly qrIban?: string | null;
  readonly memo?: string | null;
}): string | null {
  if (
    input.paymentType === 'outbound' &&
    (input.partnerCountryCode === 'CH' || input.partnerCountryCode === 'LI') &&
    input.qrIban &&
    !isSwissPaymentReferenceValid(input.memo)
  ) {
    return SWISS_PAYMENT_REFERENCE_WARNING;
  }
  return null;
}

/**
 * Turn a sale order reference into the payment reference of a Swiss journal
 * (_process_reference_for_sale_order, account_journal.py:14-23).
 *
 * With the Swiss model every non-digit character becomes its decimal code
 * point and the result is a QRR number. Any other model is the base module's
 * behavior, which this package does not port; the reference is returned
 * unchanged.
 */
export function processSaleOrderReference(
  orderReference: string,
  invoiceReferenceModel?: string | null,
): string {
  if (invoiceReferenceModel !== SWISS_INVOICE_REFERENCE_MODEL.value) return orderReference;
  const invoiceRef = [...orderReference]
    .map((char) => (/[0-9]/.test(char) ? char : String(char.codePointAt(0))))
    .join('');
  return computeQrrNumber(invoiceRef);
}

// Pure port of the Sweden OCR payment-reference behavior.
//
// Source: odoo-old/addons/l10n_se/models/account_move.py,
// account_journal.py and res_partner.py (Odoo 20 @ 67611077d3ee). Recordsets,
// ORM fields, onchange plumbing and constraint triggers stay in the caller:
// these functions decide the reference string, the warning payload or the
// message Odoo would raise.

/** The three invoice reference models l10n_se adds to the journal selection. */
export type SeOcrReferenceModel = 'se_ocr2' | 'se_ocr3' | 'se_ocr4';

export interface SeOcrReferenceModelOption {
  readonly value: SeOcrReferenceModel;
  readonly label: string;
}

/** account_journal.py:11-18 selection_add values, in Odoo order. */
export const SE_OCR_REFERENCE_MODELS: readonly SeOcrReferenceModelOption[] = [
  { value: 'se_ocr2', label: 'Sweden OCR Level 1 & 2 (1255)' },
  { value: 'se_ocr3', label: 'Sweden OCR Level 3 (12658)' },
  { value: 'se_ocr4', label: 'Sweden OCR Level 4 (001271)' },
];

/** account_journal.py:19 field default and :24 minimum. */
export const SE_OCR_DEFAULT_LENGTH = 6;
export const SE_OCR_MIN_LENGTH = 6;

/** Error code of a reference longer than the journal's OCR length setting. */
export type SeOcrErrorCode = 'ocr_reference_too_long';

/** Odoo raises UserError for a too-long OCR4 reference; callers re-raise it. */
export class SeOcrError extends Error {
  readonly code: SeOcrErrorCode;

  constructor(code: SeOcrErrorCode, message: string) {
    super(message);
    this.name = 'SeOcrError';
    this.code = code;
  }
}

/**
 * python-stdnum luhn.checksum: from the right, double every second digit
 * (subtract 9 when above 9) and sum. Only ASCII digits are accepted here;
 * Python's int() also accepts other Unicode decimal digits, a documented
 * difference. Non-digits throw instead of Python's ValueError.
 */
export function luhnChecksum(value: string): number {
  let sum = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[value.length - 1 - index] as string;
    if (!/[0-9]/.test(char)) {
      throw new TypeError(`luhn: non-digit ${JSON.stringify(char)} in ${JSON.stringify(value)}`);
    }
    let digit = Number(char);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum;
}

/**
 * python-stdnum luhn.calc_check_digit: the digit to append so the whole
 * number passes the checksum. It checksums `reference + '0'` because
 * appending shifts every payload digit to the next doubling parity.
 */
export function luhnCheckDigit(reference: string): string {
  return String((10 - (luhnChecksum(reference + '0') % 10)) % 10);
}

/**
 * python-stdnum luhn.validate as used by the two Odoo constraints: a
 * non-empty all-digit reference whose checksum is 0 mod 10. Odoo catches
 * every exception from validate, so empty and non-digit values are invalid.
 */
export function isValidLuhn(reference: string | null | undefined): boolean {
  if (!reference || !/^[0-9]+$/.test(reference)) return false;
  return luhnChecksum(reference) % 10 === 0;
}

/** account_move.py:12-14 `_get_invoice_reference_se_ocr2`. */
export function seOcr2(reference: string): string {
  return reference + luhnCheckDigit(reference);
}

/**
 * account_move.py:16-19 `_get_invoice_reference_se_ocr3`: prefix the first
 * digit of the reference length plus two, then the check digit.
 */
export function seOcr3(reference: string): string {
  const withLength = reference + String(reference.length + 2).slice(0, 1);
  return withLength + luhnCheckDigit(withLength);
}

/**
 * account_move.py:21-30 `_get_invoice_reference_se_ocr4`: zero-pad to
 * `ocrLength - 1` (the journal's l10n_se_invoice_ocr_length) and append the
 * check digit. Odoo raises UserError when the reference plus its check digit
 * exceeds the configured length; this returns SeOcrError with the same text.
 */
export function seOcr4(reference: string, ocrLength: number = SE_OCR_DEFAULT_LENGTH): string {
  if (reference.length + 1 > ocrLength) {
    throw new SeOcrError(
      'ocr_reference_too_long',
      'OCR Reference Number length is greater than allowed. ' +
        `Allowed length in invoice journal setting is ${ocrLength}.`,
    );
  }
  const padded = reference.padStart(ocrLength - 1, '0');
  return padded + luhnCheckDigit(padded);
}

/**
 * account_move.py:4553-4559 `_get_invoice_computed_reference` dispatch for
 * the three SE models: 'se_ocr2', 'se_ocr3' or 'se_ocr4' selects the builder.
 * A different model is the caller's concern (the base account module's
 * reference models); it returns the reference unchanged here.
 */
export function seOcrReference(
  model: string,
  reference: string,
  ocrLength: number = SE_OCR_DEFAULT_LENGTH,
): string {
  switch (model) {
    case 'se_ocr2':
      return seOcr2(reference);
    case 'se_ocr3':
      return seOcr3(reference);
    case 'se_ocr4':
      return seOcr4(reference, ocrLength);
    default:
      return reference;
  }
}

/** Python str.isdecimal: non-empty and every character a decimal digit. */
export function isDecimalText(value: string): boolean {
  return /^\p{Nd}+$/u.test(value);
}

export interface SeOcrPartner {
  /** `partner.ref`, the internal reference. */
  readonly ref: string | null;
  /** `partner.id`. */
  readonly id: string | number | bigint;
}

/**
 * account_move.py:45-55: the partner source is its ref when
 * `str(partner.ref).isdecimal()`, else the partner id as text.
 */
export function seOcrPartnerSource(partner: SeOcrPartner): string {
  const ref = partner.ref ?? '';
  return isDecimalText(ref) ? ref : String(partner.id);
}

/** account_move.py:33-43: the invoice source is the move id as text. */
export function seOcrInvoiceSource(invoiceId: string | number | bigint): string {
  return String(invoiceId);
}

/** account_move.py:45-55: partner variant of the three builders. */
export function seOcrReferenceForPartner(
  model: string,
  partner: SeOcrPartner,
  ocrLength: number = SE_OCR_DEFAULT_LENGTH,
): string {
  return seOcrReference(model, seOcrPartnerSource(partner), ocrLength);
}

/** account_move.py:33-43: invoice variant of the three builders. */
export function seOcrReferenceForInvoice(
  model: string,
  invoiceId: string | number | bigint,
  ocrLength: number = SE_OCR_DEFAULT_LENGTH,
): string {
  return seOcrReference(model, seOcrInvoiceSource(invoiceId), ocrLength);
}

/**
 * account_journal.py:21-25 `_check_l10n_se_invoice_ocr_length`: a length
 * below 6 is invalid. Returns Odoo's ValidationError message or null.
 */
export function checkSeOcrLength(length: number): string | null {
  if (length < SE_OCR_MIN_LENGTH) {
    return (
      'OCR Reference Number length need to be greater than 5. ' +
      'Please correct settings under invoice journal settings.'
    );
  }
  return null;
}

export interface SeVendorPaymentReferenceInput {
  /** `invoice.payment_reference`, null when unset. */
  readonly paymentReference: string | null;
  /** `invoice.state`. */
  readonly state: string;
  /** `invoice.partner_id`, null when the partner is unset. */
  readonly partner: { readonly checkVendorOcr: boolean } | null;
  /** `invoice.move_type`. */
  readonly moveType: string;
  /** `invoice.country_code` (the company fiscal country code). */
  readonly fiscalCountryCode: string | null;
}

/**
 * account_move.py:64-77 `_l10n_se_check_payment_reference`: only a vendor
 * bill (`in_invoice`) whose partner asks for OCR checking, in a Swedish
 * company, with a payment reference or in the posted state, is validated.
 * An empty reference in posted state is invalid, exactly like Odoo's
 * luhn.validate('') raising. Returns the ValidationError message or null.
 */
export function checkSeVendorPaymentReference(input: SeVendorPaymentReferenceInput): string | null {
  const applies =
    (Boolean(input.paymentReference) || input.state === 'posted') &&
    input.partner !== null &&
    input.moveType === 'in_invoice' &&
    input.partner.checkVendorOcr &&
    input.fiscalCountryCode === 'SE';
  if (!applies) return null;
  if (isValidLuhn(input.paymentReference)) return null;
  return "Vendor require OCR Number as payment reference. Payment reference isn't a valid OCR Number.";
}

/**
 * account_move.py:57-62 `_onchange_partner_id`, SE branch: a vendor bill for
 * a partner with a default vendor payment reference sets it as the payment
 * reference. Returns the value to set, or null to leave it unchanged; the
 * base onchange stays in the caller.
 */
export function seVendorPaymentReferenceOnchange(input: {
  readonly partner: { readonly defaultVendorPaymentRef: string | null } | null;
  readonly moveType: string;
}): string | null {
  if (input.partner && input.moveType === 'in_invoice' && input.partner.defaultVendorPaymentRef) {
    return input.partner.defaultVendorPaymentRef;
  }
  return null;
}

export interface SeVendorOcrWarning {
  readonly title: string;
  readonly message: string;
}

/**
 * res_partner.py:14-21 `onchange_l10n_se_default_vendor_payment_ref`: when
 * the reference is not the empty string (Odoo compares only against '',
 * so an unset False/None also enters) and the vendor OCR check is on, an
 * invalid Luhn reference returns the warning payload; valid returns null.
 */
export function seVendorDefaultReferenceWarning(input: {
  readonly defaultVendorPaymentRef: string | null;
  readonly checkVendorOcr: boolean;
}): SeVendorOcrWarning | null {
  if (input.defaultVendorPaymentRef === '' || !input.checkVendorOcr) return null;
  if (isValidLuhn(input.defaultVendorPaymentRef)) return null;
  return {
    title: 'Warning',
    message: "Default vendor OCR number isn't a valid OCR number.",
  };
}

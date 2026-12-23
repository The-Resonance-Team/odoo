/**
 * Pure port of the payment pieces of l10n_in_pos:
 * models/pos_payment_method.py and models/res_partner_bank.py.
 *
 * Recordsets, the unique constraint and the QR image rendering are not
 * ported; each function decides one value or returns the message Odoo raises.
 */

/** A QR method entry of `_get_available_qr_methods`: `(code, label, sequence)`. */
export interface QrMethod {
  readonly code: string;
  readonly label: string;
  readonly sequence: number;
}

/**
 * `res.partner.bank._get_available_qr_methods`
 * (l10n_in_pos/models/res_partner_bank.py:10-14): India appends the UPI
 * method with sequence 10. The `_()` translation is not ported (English
 * label).
 */
export function availableQrMethods(
  base: readonly QrMethod[],
  countryCode: string | null,
): readonly QrMethod[] {
  if (countryCode !== 'IN') {
    return base;
  }
  return [...base, { code: 'upi', label: 'UPI', sequence: 10 }];
}

/**
 * `res.partner.bank._get_qr_code_generation_params`
 * (l10n_in_pos/models/res_partner_bank.py:16-20): UPI has no generation
 * parameters (`None`), which avoids the base `NotImplementedError`.
 *
 * `handled: true` is Odoo's `None` (skip parameter generation);
 * `handled: false` means the base method owns the method.
 */
export type QrGenerationParams = { readonly handled: true } | { readonly handled: false };

/** The UPI branch of `_get_qr_code_generation_params` (res_partner_bank.py:16-20). */
export function qrCodeGenerationParams(qrMethod: string): QrGenerationParams {
  return qrMethod === 'upi' ? { handled: true } : { handled: false };
}

/** The fields `get_qr_code_value` reads (l10n_in_pos/models/pos_payment_method.py:40-46). */
export interface UpiQrInput {
  /** `payment_method_type`. */
  readonly paymentMethodType: string | null;
  /** `qr_code_method`. */
  readonly qrCodeMethod: string | null;
  /** `upi_identifier`. */
  readonly upiIdentifier: string | null;
  /** `name`, used in the error message. */
  readonly paymentMethodName: string;
  /** `amount`, interpolated like Python's `str(float)`. */
  readonly amount: number;
  /** `journal_id.currency_id.name`. */
  readonly journalCurrencyName: string | null;
  /** `env.company.currency_id.name`, the fallback. */
  readonly companyCurrencyName: string;
}

/**
 * The result of the UPI branch: the QR value, or the `UserError` message Odoo
 * raises (the caller decides to raise). `null` means the base method owns the
 * payment method (not a bank QR code with the UPI method).
 */
export type UpiQrResult = { readonly value: string } | { readonly error: string };

/**
 * Python `str(float)` for the amount: an integral value keeps its `.0`
 * (`630.0`), unlike JavaScript's `String(630)`.
 *
 * Exact for finite values printed in plain decimal notation, which covers POS
 * amounts; very large or very small values can differ in exponent notation.
 */
function pythonFloatStr(value: number): string {
  if (Number.isNaN(value)) {
    return 'nan';
  }
  if (!Number.isFinite(value)) {
    return value < 0 ? '-inf' : 'inf';
  }
  if (Object.is(value, -0)) {
    return '-0.0';
  }
  const text = String(value);
  return Number.isInteger(value) && !text.includes('e') ? `${text}.0` : text;
}

/**
 * `pos.payment.method.get_qr_code_value`
 * (l10n_in_pos/models/pos_payment_method.py:40-46): a bank QR code using UPI
 * builds `upi://pay?pa=<upi id>&am=<amount>&cu=<currency>`, where the
 * currency is the journal's or the company's; a missing UPI id is a user
 * error.
 */
export function upiQrCodeValue(input: UpiQrInput): UpiQrResult | null {
  if (input.paymentMethodType !== 'bank_qr_code' || input.qrCodeMethod !== 'upi') {
    return null;
  }
  if (!input.upiIdentifier) {
    return { error: `Please set a UPI ID for the payment method '${input.paymentMethodName}'.` };
  }
  const currencyName = input.journalCurrencyName || input.companyCurrencyName;
  return {
    value: `upi://pay?pa=${input.upiIdentifier}&am=${pythonFloatStr(input.amount)}&cu=${currencyName}`,
  };
}

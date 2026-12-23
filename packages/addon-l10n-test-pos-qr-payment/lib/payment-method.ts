// Pure port of the POS QR payment-method decisions.
//
// Sources (Odoo 20 @ 67611077d3ee):
// - point_of_sale/models/pos_payment_method.py:388-399
//   (_check_payment_method), :423-433 (_compute_qr) and :442-458
//   (get_qr_code_value);
// - l10n_test_pos_qr_payment/tests/test_pos_qr_payment.py:9-262, which picks
//   the QR method and bank values per localization, and tests/common.py:6-58.
// Recordsets, RPC and the POS client stay in the caller.

import { buildPosQrCodeValue, type PosQrValueInput, type PosQrValueResult } from './qr-value';

/** The localizations the test addon covers. */
export type PosQrCountry = 'BE' | 'CH' | 'HK' | 'BR';

/** The qr_code_method selection values the four scenarios use. */
export type PosQrMethod = 'sct_qr' | 'ch_qr' | 'emv_qr';

/**
 * The QR method each localization selects: SEPA for Belgium
 * (test_pos_qr_payment.py:30), Swiss QR for Switzerland (:95) and the EMV
 * method (FPS / Pix) for Hong Kong (:158) and Brazil (:233).
 */
export function posQrMethod(country: PosQrCountry): PosQrMethod {
  switch (country) {
    case 'BE':
      return 'sct_qr';
    case 'CH':
      return 'ch_qr';
    case 'HK':
    case 'BR':
      return 'emv_qr';
  }
}

/** The pos.payment.method values the test addon writes for a QR Code method. */
export interface PosQrPaymentMethodValues {
  readonly name: 'QR Code';
  readonly paymentMethodType: 'bank_qr_code';
  readonly qrCodeMethod: PosQrMethod;
  readonly type: 'bank';
}

/**
 * The bank QR payment method created by each test class
 * (test_pos_qr_payment.py:26-33, :91-98, :154-161, :229-236): a bank method
 * named QR Code with the country's QR method.
 */
export function posQrPaymentMethodValues(country: PosQrCountry): PosQrPaymentMethodValues {
  return {
    name: 'QR Code',
    paymentMethodType: 'bank_qr_code',
    qrCodeMethod: posQrMethod(country),
    type: 'bank',
  };
}

/** The values _check_payment_method reads. */
export interface PosPaymentMethodCheckInput {
  readonly paymentMethodType: string | null;
  readonly qrCodeMethod: string | null;
  readonly journalType: string | null;
  readonly journalHasBankAccount: boolean;
  /** journal_id.bank_account_id._get_error_messages_for_qr(qr_code_method, False, currency). */
  readonly eligibilityError: string | null;
}

/**
 * _check_payment_method (pos_payment_method.py:388-399): the first constraint
 * message for a bank QR method, or null. Odoo raises ValidationError; this
 * returns the message. The bank account's own eligibility error is checked last.
 */
export function checkPosPaymentMethod(input: PosPaymentMethodCheckInput): string | null {
  if (input.paymentMethodType !== 'bank_qr_code') {
    return null;
  }
  if (input.journalType !== 'bank' || !input.journalHasBankAccount) {
    return 'At least one bank account must be defined on the journal to allow registering QR code payments with Bank apps.';
  }
  if (!input.qrCodeMethod) {
    return 'You must select a QR-code method to generate QR-codes for this payment method.';
  }
  return input.eligibilityError;
}

/** get_qr_code_value's arguments plus the payment method's QR configuration. */
export interface PosQrCodeValueRequest extends PosQrValueInput {
  readonly paymentMethodType: string | null;
  readonly qrCodeMethod: string | null;
}

/**
 * get_qr_code_value (pos_payment_method.py:442-458): the POS entry point.
 * A method that is not a configured bank QR method yields Odoo's UserError
 * message; otherwise the requested method is built through
 * build_qr_code_value with non-silent errors.
 */
export function posQrCodeValue(request: PosQrCodeValueRequest): PosQrValueResult {
  if (request.paymentMethodType !== 'bank_qr_code' || !request.qrCodeMethod) {
    const error = 'This payment method is not configured to generate QR codes.';
    return { ok: false, qrMethod: request.qrCodeMethod ?? '', error, userMessage: error };
  }
  return buildPosQrCodeValue({ ...request, qrMethod: request.qrCodeMethod });
}

/**
 * _compute_qr (pos_payment_method.py:423-433): the default_qr field is the QR
 * value for no amount, empty communications and no debtor partner (Odoo passes
 * False, '', '', currency, False), or null when generation raises a UserError.
 */
export function defaultQrValue(request: PosQrCodeValueRequest): string | null {
  const result = posQrCodeValue({
    ...request,
    amount: 0,
    freeCommunication: '',
    structuredCommunication: '',
    debtorPartner: null,
  });
  return result.ok ? result.value : null;
}

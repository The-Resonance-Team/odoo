// Pure port of the Swiss QR-bill availability and error checks.
// Sources: odoo-old/addons/l10n_ch/models/res_bank.py
// (_compute_l10n_ch_display_qr_bank_options :58-66,
// _l10n_ch_qr_debtor_check :234-241, _get_error_messages_for_qr :243-257,
// _check_for_qr_code_errors :259-288, _get_available_qr_methods :290-293).
// Plain values only: no ORM, recordsets or database.

import { isQrReference } from './qr-bill';

/** Countries the Swiss QR-bill serves (base.ch and base.li). */
export const SWISS_COUNTRY_CODES: ReadonlySet<string> = new Set(['CH', 'LI']);

/** Whether a country code is Switzerland or Liechtenstein. */
export function isSwissCountry(countryCode?: string | null): boolean {
  return !!countryCode && SWISS_COUNTRY_CODES.has(countryCode);
}

/**
 * Whether the QR bank options are displayed
 * (_compute_l10n_ch_display_qr_bank_options, res_bank.py:58-66).
 *
 * Odoo resolves the country in this order: the bank partner's company
 * country, else the bank company's fiscal country, else the environment
 * company's fiscal country. The caller supplies those codes already resolved.
 */
export interface SwissQrDisplayInput {
  readonly partnerCountryCode?: string | null;
  readonly bankCompanyCountryCode?: string | null;
  readonly contextCompanyCountryCode?: string | null;
}

export function displayQrBankOptions(input: SwissQrDisplayInput): boolean {
  const countryCode =
    input.partnerCountryCode ?? input.bankCompanyCountryCode ?? input.contextCompanyCountryCode;
  return isSwissCountry(countryCode);
}

/** The debtor fields the QR checks read. */
export interface SwissQrCheckPartner {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly countryCode?: string | null;
}

/**
 * Whether a debtor can receive a Swiss QR-bill
 * (_l10n_ch_qr_debtor_check, res_bank.py:234-241).
 *
 * Odoo returns False when the check passes and a message otherwise; this port
 * returns null for the passing case.
 */
export function qrDebtorCheck(debtor?: SwissQrCheckPartner | null): string | null {
  if (!debtor || !isSwissCountry(debtor.countryCode)) {
    return "The debtor partner's address isn't located in Switzerland.";
  }
  return null;
}

/** The inputs of _get_error_messages_for_qr for the Swiss method (res_bank.py:243-257). */
export interface SwissQrErrorInput {
  readonly accountType?: string | null;
  readonly debtor?: SwissQrCheckPartner | null;
  /** Currency code (EUR or CHF are accepted). */
  readonly currencyName?: string | null;
}

/**
 * The Swiss QR error banner (_get_error_messages_for_qr, res_bank.py:243-257).
 *
 * The header is only returned when another reason follows it; otherwise the
 * result is null. Reasons are joined with Odoo's \r\n. Odoo compares currency
 * ids with base.EUR/base.CHF; this port compares the currency code.
 */
export function swissQrErrorMessages(input: SwissQrErrorInput): string | null {
  const messages = ['The Swiss QR code could not be generated for the following reason(s):'];
  if (input.accountType !== 'iban') messages.push("The account type isn't QR-IBAN or IBAN.");
  const debtorCheck = qrDebtorCheck(input.debtor);
  if (input.debtor && debtorCheck) messages.push(debtorCheck);
  if (input.currencyName !== 'EUR' && input.currencyName !== 'CHF') {
    messages.push("The currency isn't EUR nor CHF.");
  }
  return messages.length > 1 ? messages.join('\r\n') : null;
}

/** The inputs of _check_for_qr_code_errors for the Swiss method (res_bank.py:259-288). */
export interface SwissQrCodeCheckInput {
  readonly creditor: SwissQrCheckPartner;
  readonly debtor?: SwissQrCheckPartner | null;
  /** The bank account number, only used in the creditor address message. */
  readonly accountNumber: string;
  readonly qrIban?: string | null;
  readonly structuredCommunication?: string | null;
}

/**
 * Blocking Swiss QR errors (_check_for_qr_code_errors, res_bank.py:259-288).
 *
 * Checked in Odoo's order: the creditor address, the debtor address when a
 * debtor exists, the QR-reference required by a QR-IBAN, and finally the
 * debtor country check (which also rejects a missing debtor). Returns null
 * when nothing blocks the QR code.
 */
export function checkSwissQrCode(input: SwissQrCodeCheckInput): string | null {
  const partnerFieldsSet = (partner: SwissQrCheckPartner): boolean =>
    !!partner.zip && !!partner.city && !!partner.countryCode;

  if (!partnerFieldsSet(input.creditor)) {
    return (
      'The partner set on the bank account meant to receive the payment ' +
      `(${input.accountNumber}) must have the necessary postal address information ` +
      '(zip, city and country).'
    );
  }
  if (input.debtor && !partnerFieldsSet(input.debtor)) {
    return 'The partner must have the necessary postal address information (zip, city and country).';
  }
  if (input.qrIban && !isQrReference(input.structuredCommunication)) {
    return 'When using a QR-IBAN as the destination account of a QR-code, the payment reference must be a QR-reference.';
  }
  const debtorCheck = qrDebtorCheck(input.debtor);
  if (debtorCheck) return debtorCheck;
  return null;
}

/** One available QR method, as returned by _get_available_qr_methods. */
export interface QrMethod {
  readonly code: string;
  readonly name: string;
  readonly sequence: number;
}

/** The Swiss QR method Odoo appends (_get_available_qr_methods, res_bank.py:290-293). */
export const SWISS_QR_METHOD: QrMethod = {
  code: 'ch_qr',
  name: 'Swiss QR bill',
  sequence: 10,
};

/**
 * Append the Swiss method to the methods provided by the base module
 * (res_bank.py:290-293). The base list itself is another module's behavior.
 */
export function appendSwissQrMethod<T extends QrMethod>(methods: readonly T[]): (T | QrMethod)[] {
  return [...methods, SWISS_QR_METHOD];
}

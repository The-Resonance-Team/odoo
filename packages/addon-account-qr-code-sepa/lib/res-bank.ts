// Pure port of account_qr_code_sepa/res.partner.bank.
//
// Source: odoo-old/addons/account_qr_code_sepa/models/res_bank.py (Odoo 20 @
// 67611077d3ee). Recordsets, ORM fields, translations and barcode rendering
// stay in the caller: these functions decide the SEPA Credit Transfer QR
// values, a generated value, or the message Odoo would raise.
import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

import { isValidStructuredReference, sanitizeStructuredReference } from './structured-reference';

export interface SepaBank {
  readonly bankBic: string | null;
  readonly holderName: string | null;
  readonly partnerName: string | null;
  /** `sanitized_account_number`: the account number without formatting. */
  readonly sanitizedAccountNumber: string | null;
  /** `account_type`: 'iban' or another selection value. */
  readonly accountType: string | null;
}

export interface SepaCurrency {
  readonly name: string;
  /** `res.currency.rounding`. */
  readonly rounding: number;
  /** `res.currency.decimal_places`. */
  readonly decimalPlaces: number;
}

export interface SepaQrInput {
  readonly qrMethod: string;
  readonly bank: SepaBank;
  readonly amount: number;
  readonly currency: SepaCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}

export interface SepaCheckInput {
  readonly qrMethod: string;
  readonly bank: SepaBank;
  readonly currency: SepaCurrency;
  /** `base.sepa_zone` country codes; the caller resolves the reference data. */
  readonly sepaZoneCountryCodes: readonly string[];
}

export interface QrGenerationParams {
  readonly barcodeType: 'QR';
  readonly quiet: number;
  readonly width: number;
  readonly height: number;
  readonly humanreadable: number;
  readonly value: string;
}

export type QrMethod = readonly [code: string, name: string, priority: number];

// Countries whose IBAN country prefix is not the SEPA country code
// (res_bank.py:54-55): Åland Islands and Finland both use 'FI', and the
// overseas/dependencies use their parent's prefix.
const NON_IBAN_CODES: ReadonlySet<string> = new Set([
  'AX',
  'NC',
  'YT',
  'TF',
  'BL',
  'RE',
  'MF',
  'GP',
  'PM',
  'PF',
  'GF',
  'MQ',
  'JE',
  'GG',
  'IM',
]);

/**
 * `float_repr` (odoo/tools/float_utils.py:313-330): zero at the precision
 * becomes 0.0, then a fixed number of fractional digits.
 */
export function floatRepr(value: number, precisionDigits: number): string {
  const normalized = isCurrencyZero(value, 10 ** -precisionDigits) ? 0 : value;
  return normalized.toFixed(precisionDigits);
}

/** Python slicing `value[:max]` by code point. */
function truncateCodePoints(value: string, max: number): string {
  const chars = [...value];
  return chars.length > max ? chars.slice(0, max).join('') : value;
}

/**
 * `_get_qr_vals` (res_bank.py:11-36) for 'sct_qr': the 12 SEPA Credit
 * Transfer lines. A valid structured communication replaces the free one;
 * otherwise the structured field is empty and the free comment is used.
 * Another method returns null: Odoo delegates to the next addon's override.
 */
export function getSepaQrVals(input: SepaQrInput): string[] | null {
  if (input.qrMethod !== 'sct_qr') {
    return null;
  }
  let structuredCommunication = input.structuredCommunication ?? '';
  let comment = '';
  if (structuredCommunication && isValidStructuredReference(structuredCommunication)) {
    structuredCommunication = sanitizeStructuredReference(structuredCommunication);
  } else {
    structuredCommunication = '';
    comment = input.freeCommunication || '';
  }

  const rounded = roundCurrency(input.amount, input.currency.rounding);
  const formattedAmount = input.currency.name + floatRepr(rounded, input.currency.decimalPlaces);
  const name = input.bank.holderName || input.bank.partnerName || '';
  return [
    'BCD', // Service Tag
    '002', // Version
    '1', // Character Set
    'SCT', // Identification Code
    input.bank.bankBic || '', // BIC of the Beneficiary Bank
    truncateCodePoints(name, 71), // Name of the Beneficiary
    input.bank.sanitizedAccountNumber ?? '', // Account Number of the Beneficiary
    formattedAmount, // Currency + Amount of the Transfer
    '', // Purpose of the Transfer
    structuredCommunication, // Remittance Information (Structured)
    truncateCodePoints(comment, 141), // Remittance Information (Unstructured)
    '', // Beneficiary to Originator Information
  ];
}

/**
 * `_get_qr_code_generation_params` (res_bank.py:38-48): the barcode values
 * for 'sct_qr', the 12 lines joined by a newline, or null for another method.
 */
export function getSepaQrCodeGenerationParams(input: SepaQrInput): QrGenerationParams | null {
  if (input.qrMethod !== 'sct_qr') {
    return null;
  }
  return {
    barcodeType: 'QR',
    quiet: 0,
    width: 128,
    height: 128,
    humanreadable: 1,
    value: (getSepaQrVals(input) as string[]).join('\n'),
  };
}

/**
 * `_get_error_messages_for_qr` (res_bank.py:50-67) for 'sct_qr': the
 * currency must be EUR, the account an IBAN, and its country prefix in the
 * SEPA zone (minus the non-IBAN codes). Odoo joins the messages with CRLF.
 * Another method returns null.
 */
export function getSepaErrorMessages(input: SepaCheckInput): string | null {
  if (input.qrMethod !== 'sct_qr') {
    return null;
  }
  const sepaIbanCodes = new Set(
    input.sepaZoneCountryCodes.filter((code) => !NON_IBAN_CODES.has(code)),
  );
  const errors: string[] = [];
  if (input.currency.name !== 'EUR') {
    errors.push(`Can't generate a SEPA QR Code with the ${input.currency.name} currency.`);
  }
  if (input.bank.accountType !== 'iban') {
    errors.push("Can't generate a SEPA QR code if the account type isn't IBAN.");
  }
  const account = input.bank.sanitizedAccountNumber;
  if (!(account && sepaIbanCodes.has(account.slice(0, 2)))) {
    errors.push("Can't generate a SEPA QR code with a non SEPA iban.");
  }
  return errors.length > 0 ? errors.join('\r\n') : null;
}

/**
 * `_check_for_qr_code_errors` (res_bank.py:69-74) for 'sct_qr': a holder or
 * partner name is required. Returns the message or null.
 */
export function checkSepaQrCodeErrors(input: {
  readonly qrMethod: string;
  readonly bank: SepaBank;
}): string | null {
  if (input.qrMethod === 'sct_qr' && !input.bank.holderName && !input.bank.partnerName) {
    return 'The account receiving the payment must have an account holder name or partner name set.';
  }
  return null;
}

/**
 * `_get_available_qr_methods` (res_bank.py:76-80): append the SEPA method
 * with priority 20.
 */
export function getAvailableSepaQrMethods(existing: readonly QrMethod[]): QrMethod[] {
  return [...existing, ['sct_qr', 'SEPA Credit Transfer QR', 20]];
}

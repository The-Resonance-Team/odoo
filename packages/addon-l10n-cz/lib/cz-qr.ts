// Pure port of l10n_cz/res.partner.bank QR behavior.
//
// Source: odoo-old/addons/l10n_cz/models/res_bank.py (Odoo 20 @
// 67611077d3ee), lines 9-67, plus the account-number sanitizer of
// odoo/addons/base/models/res_partner_bank.py:8-11. Recordsets, ORM fields,
// translations, the barcode image and the error-raising wrapper stay in the
// caller: these functions decide the CZK QR string, its barcode values, or the
// message Odoo would raise.

export interface CzkQrInvoice {
  /** Invoice name (`account.move.name`), used as the variable symbol. */
  readonly name: string | null;
  /** `invoice_date_due` as ISO date text (YYYY-MM-DD). */
  readonly invoiceDateDue: string | null;
}

export interface CzkQrInput {
  /** Raw or sanitized account number; ACC always uses the sanitized form. */
  readonly accountNumber: string | null;
  readonly amount: number;
  readonly currencyName: string;
  /** The invoice found by `czQrInvoiceSearchDomain`, or null. */
  readonly invoice: CzkQrInvoice | null;
  readonly freeCommunication: string | null;
  readonly holderName: string | null;
  readonly partnerName: string | null;
}

export interface CzkQrCheckInput {
  /** `currency.id == base.CZK.id`; the caller resolves the currency. */
  readonly currencyIsCzk: boolean;
  readonly accountType: string | null;
  readonly sanitizedAccountNumber: string | null;
}

export interface CzkQrGenerationParams {
  readonly barcodeType: 'QR';
  readonly quiet: number;
  readonly width: number;
  readonly height: number;
  readonly value: string;
}

export type CzQrMethod = readonly [code: string, name: string, priority: number];

/** One domain term: a leaf, or a prefix operator. */
export type CzDomainLeaf = readonly [field: string, operator: string, value: string];
export type CzDomain = readonly (CzDomainLeaf | '|' | '&' | '!')[];

/**
 * `sanitize_account_number` (base/models/res_partner_bank.py:8-11):
 * `re.sub(r'\W+', '', account_number).upper()`, or null for an empty value
 * (Odoo returns False). Python's `\W` is Unicode-aware; the port uses the
 * ASCII class, which is exact for Czech IBANs and domestic account numbers.
 */
export function sanitizeBankAccountNumber(accountNumber: string | null): string | null {
  return accountNumber ? accountNumber.replace(/\W+/g, '').toUpperCase() : null;
}

/** Python `repr(float)`: the f-string rendering of AM at res_bank.py:20. */
export function pythonFloatRepr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';
  const sign = value < 0 ? '-' : '';
  const [mantissa, exponentText] = Math.abs(value).toExponential().split('e') as [string, string];
  const digits = mantissa.replace('.', '');
  const exponent = parseInt(exponentText, 10);
  if (exponent < -4 || exponent >= 16) {
    const fraction = digits.length > 1 ? `.${digits.slice(1)}` : '';
    const magnitude = String(Math.abs(exponent)).padStart(2, '0');
    return `${sign}${digits[0]}${fraction}e${exponent < 0 ? '-' : '+'}${magnitude}`;
  }
  const pointAt = exponent + 1;
  if (pointAt <= 0) return `${sign}0.${'0'.repeat(-pointAt)}${digits}`;
  if (pointAt >= digits.length) return `${sign}${digits}${'0'.repeat(pointAt - digits.length)}.0`;
  return `${sign}${digits.slice(0, pointAt)}.${digits.slice(pointAt)}`;
}

/** Python slicing `value[:max]` by code point. */
function truncateCodePoints(value: string, max: number): string {
  const chars = [...value];
  return chars.length > max ? chars.slice(0, max).join('') : value;
}

/** `invoice.invoice_date_due.strftime('%Y%m%d')` of an ISO date. */
function compactDate(isoDate: string): string {
  return isoDate.slice(0, 10).replace(/-/g, '');
}

/**
 * The account.move search of `_get_qr_vals` (res_bank.py:11-16), without the
 * company domain the caller prepends: `'|', ('payment_reference', '=',
 * free_communication), ('name', '=', free_communication)`. Odoo passes False
 * for an unset communication; the port uses the empty string.
 */
export function czQrInvoiceSearchDomain(freeCommunication: string | null): CzDomain {
  const value = freeCommunication ?? '';
  return ['|', ['payment_reference', '=', value], ['name', '=', value]];
}

/**
 * `_get_qr_vals` (res_bank.py:9-36) for 'czk_qr': the SPD 1.0 short payment
 * descriptor. Fields are emitted in Odoo's dict order and skipped when falsy
 * (a zero amount, an empty string): ACC, AM, CC, DT, MSG, RN, PT, X-VS.
 * MSG is cut to 60 and RN to 35 code points; X-VS keeps the digits of the
 * invoice name. Another method returns null: Odoo delegates to the next
 * addon's override. Odoo raises TypeError when both holder and partner name
 * are unset; the port treats the missing name as empty.
 */
export function buildCzkQrPayload(input: CzkQrInput): string | null {
  const variableSymbol = input.invoice?.name ? input.invoice.name.replace(/\D+/g, '') : '';
  const fields: readonly (readonly [string, string])[] = [
    ['ACC', sanitizeBankAccountNumber(input.accountNumber) ?? ''],
    ['AM', input.amount === 0 ? '' : pythonFloatRepr(input.amount)],
    ['CC', input.currencyName],
    ['DT', input.invoice?.invoiceDateDue ? compactDate(input.invoice.invoiceDateDue) : ''],
    ['MSG', input.freeCommunication ? truncateCodePoints(input.freeCommunication, 60) : ''],
    ['RN', truncateCodePoints(input.holderName || input.partnerName || '', 35)],
    ['PT', 'IP'],
    ['X-VS', variableSymbol],
  ];
  const data = fields
    .filter(([, value]) => value !== '')
    .map(([key, value]) => `${key}:${value}`)
    .join('*');
  return `SPD*1.0*${data}*`;
}

/**
 * `_get_qr_code_generation_params` (res_bank.py:38-47) for 'czk_qr': the QR
 * barcode values (128x128, no quiet zone). Rendering stays out of scope.
 * Another method returns null.
 */
export function czkQrCodeGenerationParams(input: CzkQrInput): CzkQrGenerationParams | null {
  const value = buildCzkQrPayload(input);
  if (value === null) return null;
  return { barcodeType: 'QR', quiet: 0, width: 128, height: 128, value };
}

/**
 * `_get_error_messages_for_qr` (res_bank.py:49-61) for 'czk_qr': the
 * currency must be CZK, the account an IBAN, and the sanitized number set.
 * Odoo joins the messages with CRLF and returns None when there are none;
 * the caller raises the returned text as a UserError.
 */
export function czQrErrorMessages(input: CzkQrCheckInput): string | null {
  const errors: string[] = [];
  if (!input.currencyIsCzk) {
    errors.push('The bank account currency must be CZK to generate the QR code.');
  }
  if (input.accountType !== 'iban') {
    errors.push('The bank account type must be IBAN to generate the QR code.');
  }
  if (!input.sanitizedAccountNumber) {
    errors.push('An IBAN account number is required to generate the QR code.');
  }
  return errors.length > 0 ? errors.join('\r\n') : null;
}

/**
 * `_get_available_qr_methods` (res_bank.py:63-67): append the CZK method with
 * priority 50. The caller owns the base list and the label translation.
 */
export function availableCzkQrMethods(existing: readonly CzQrMethod[]): CzQrMethod[] {
  return [...existing, ['czk_qr', 'CZK QR', 50]];
}

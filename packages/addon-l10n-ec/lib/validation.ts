// Pure port of the Ecuadorian identifier checks used by l10n_ec.
//
// Odoo validates EC_DNI (Cédula) with stdnum.ec.ci.validate
// (addons/l10n_ec/tools/partner_identifiers.py:8-17) and the generic EC VAT
// field with res.partner.check_vat_ec -> is_valid_ruc_ec
// (odoo/addons/base/models/res_partner.py:2009-2011, :2449-2450), which only
// checks length 10/13 and decimal digits. validateEcRuc additionally follows
// the stdnum.ec.ruc algorithm, which Odoo does not run on the VAT field.
//
// stdnum reference: https://github.com/arthurdejong/python-stdnum
// stdnum/ec/ci.py and stdnum/ec/ruc.py.
import { isFinalConsumer } from './identification';

export type EcValidationReason = 'length' | 'format' | 'component' | 'checksum';

export interface EcValidationResult {
  readonly valid: boolean;
  /** Compacted value (whitespace, '-', and for VAT also '.' removed, uppercased). */
  readonly value: string;
  /** First failing rule, null when valid. */
  readonly reason: EcValidationReason | null;
}

const ok = (value: string): EcValidationResult => ({ valid: true, value, reason: null });
const fail = (value: string, reason: EcValidationReason): EcValidationResult => ({
  valid: false,
  value,
  reason,
});

/** stdnum ec.ci.compact: clean(number, ' -').upper() (ci.py). */
export function compactEcCedula(number: string): string {
  return number.replace(/[ -]/g, '').toUpperCase();
}

/** res.partner.check_vat_ec: clean(vat, ' -.').upper().strip() (res_partner.py:2009-2010). */
export function compactEcVat(vat: string): string {
  return vat.replace(/[ .-]/g, '').toUpperCase().trim();
}

const ASCII_DIGITS = /^[0-9]+$/;
const DECIMAL_DIGITS = /^\p{Nd}+$/u;

function validProvince(number: string): boolean {
  const province = number.slice(0, 2);
  return (province >= '01' && province <= '24') || province === '30' || province === '50';
}

/**
 * stdnum.ec.ci: 10 digits, a province code, a person-type digit and the
 * module-10 check digit (ci.py validate/_checksum).
 */
export function validateEcCedula(number: string): EcValidationResult {
  const value = compactEcCedula(number);
  if (value.length !== 10) return fail(value, 'length');
  if (!ASCII_DIGITS.test(value)) return fail(value, 'format');
  if (!validProvince(value)) return fail(value, 'component');
  if ((value[2] as string) > '6') return fail(value, 'component');
  let sum = 0;
  for (let i = 0; i < value.length; i += 1) {
    const weighted = (i % 2 === 0 ? 2 : 1) * Number(value[i]);
    sum += weighted > 9 ? weighted - 9 : weighted;
  }
  return sum % 10 === 0 ? ok(value) : fail(value, 'checksum');
}

export function isValidEcCedula(number: string): boolean {
  return validateEcCedula(number).valid;
}

function rucChecksum(number: string, weights: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length && i < number.length; i += 1) {
    sum += (weights[i] as number) * Number(number[i]);
  }
  return sum % 11;
}

function validateNaturalRuc(number: string): EcValidationResult {
  if (number.slice(-3) === '000') return fail(number, 'component');
  const ci = validateEcCedula(number.slice(0, 10));
  return ci.valid ? ok(number) : fail(number, ci.reason ?? 'checksum');
}

function validatePublicRuc(number: string): EcValidationResult {
  if (number.slice(-4) === '0000') return fail(number, 'component');
  return rucChecksum(number.slice(0, 9), [3, 2, 7, 6, 5, 4, 3, 2, 1]) === 0
    ? ok(number)
    : fail(number, 'checksum');
}

function validateJuridicalRuc(number: string): EcValidationResult {
  if (number.slice(-3) === '000') return fail(number, 'component');
  return rucChecksum(number.slice(0, 10), [4, 3, 2, 7, 6, 5, 4, 3, 2, 1]) === 0
    ? ok(number)
    : fail(number, 'checksum');
}

/**
 * stdnum.ec.ruc: 13 digits; the third digit selects natural (0-5),
 * public-or-natural (6) or juridical-or-public (9) validation (ruc.py).
 */
export function validateEcRuc(number: string): EcValidationResult {
  const value = compactEcCedula(number);
  if (value.length !== 13) return fail(value, 'length');
  if (!ASCII_DIGITS.test(value)) return fail(value, 'format');
  if (!validProvince(value)) return fail(value, 'component');
  const kind = value[2] as string;
  if (kind < '6') return validateNaturalRuc(value);
  if (kind === '6') {
    const publicRuc = validatePublicRuc(value);
    return publicRuc.valid ? publicRuc : validateNaturalRuc(value);
  }
  if (kind === '9') {
    const publicRuc = validatePublicRuc(value);
    return publicRuc.valid ? publicRuc : validateJuridicalRuc(value);
  }
  return fail(value, 'component');
}

export function isValidEcRuc(number: string): boolean {
  return validateEcRuc(number).valid;
}

/**
 * res.partner.is_valid_ruc_ec (res_partner.py:2449-2450): Odoo's EC VAT check
 * is only length 10 or 13 plus decimal digits, not a check-digit test.
 * Python's str.isdecimal is Unicode, so \p{Nd} is used.
 */
export function isValidEcVat(vat: string): boolean {
  const value = compactEcVat(vat);
  return (value.length === 10 || value.length === 13) && DECIMAL_DIGITS.test(value);
}

export interface EcVatValidationFacts {
  readonly countryCode: string | null | undefined;
  /** Key of the partner's preferred tax identifier (EC_RUC, EC_DNI, ...). */
  readonly identifierKey: string | null | undefined;
  readonly identifierValue: string | null | undefined;
}

/**
 * _compute_l10n_ec_vat_validation (res_partner.py:56-66): no message outside
 * Ecuador, without a preferred identifier or for the final consumer; the
 * message names the invalid value.
 *
 * Odoo calls _validate_identifier with validation=False, and that path
 * returns the value unchecked for every identifier without a
 * validation_function (res_partner.py:1486-1487, :1586-1626). In practice only
 * EC_DNI, whose metadata carries stdnum.ec.ci.validate, can fail; an EC_RUC is
 * never reported here even when invalid. isValidEcVat ports the EC VAT check
 * for callers that want the real answer.
 */
export function ecVatValidationMessage(facts: EcVatValidationFacts): string | null {
  if (facts.countryCode !== 'EC') return null;
  const value = facts.identifierValue;
  if (!value || isFinalConsumer(value)) return null;
  const valid = facts.identifierKey === 'EC_DNI' ? isValidEcCedula(value) : true;
  if (valid) return null;
  return (
    `The VAT ${value} seems to be invalid as the tenth digit doesn't comply with the validation ` +
    'algorithm (SRI has stated that this validation is not required anymore for some VAT numbers)'
  );
}

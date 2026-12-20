// Pure port of the Dominican Republic partner-identifier behavior.
//
// Source: odoo-old/addons/l10n_do/tools/partner_identifiers.py:1-18 and
// odoo-old/addons/l10n_do/models/res_partner.py:10-26 (Odoo 20 @
// 67611077d3ee). Odoo validates DO_CEDULA with python-stdnum
// (requirements.txt pins 1.19/2.2); stdnum.do.cedula and stdnum.do.rnc are
// reimplemented here. Recordsets and the ORM validation caller stay out.
import whitelists from './identifier-whitelists.json';

/** Why a value is not valid, mirroring stdnum's exception classes. */
export type DoIdentifierIssue = 'invalid_format' | 'invalid_length' | 'invalid_checksum';

/** stdnum validate() result without the exception: valid plus the normalized value. */
export interface DoIdentifierValidation {
  readonly valid: boolean;
  /** The compacted value (separators removed); for invalid input, the best effort. */
  readonly value: string;
  readonly issue: DoIdentifierIssue | null;
}

const CEDULA_WHITELIST: ReadonlySet<string> = new Set(whitelists.cedula);
const RNC_WHITELIST: ReadonlySet<string> = new Set(whitelists.rnc);

/** stdnum.util.clean for the ' -' separators both DO identifiers accept. */
function compact(value: string): string {
  return value.replaceAll(' ', '').replaceAll('-', '');
}

// Python str.isdigit accepts non-ASCII digits; this port only handles ASCII,
// the digits the DGII identifiers use (recorded as a gap in the ledger).
const DIGITS = /^[0-9]+$/;

/** stdnum.luhn.checksum for the decimal alphabet: 0 means valid. */
function luhnChecksum(number: string): number {
  const values = [...number].reverse().map(Number);
  return (
    values.reduce((sum, value, index) => {
      if (index % 2 === 0) return sum + value;
      const doubled = value * 2;
      return sum + Math.floor(doubled / 10) + (doubled % 10);
    }, 0) % 10
  );
}

/**
 * stdnum.do.cedula.validate (cedula.py: compact/validate):
 * digits, whitelist, 11 digits, then Luhn. A whitelisted number skips the
 * length and checksum checks, exactly as in stdnum.
 */
export function validateDoCedula(value: string): DoIdentifierValidation {
  const number = compact(value);
  if (!DIGITS.test(number)) return { valid: false, value: number, issue: 'invalid_format' };
  if (CEDULA_WHITELIST.has(number)) return { valid: true, value: number, issue: null };
  if (number.length !== 11) return { valid: false, value: number, issue: 'invalid_length' };
  if (luhnChecksum(number) !== 0) {
    return { valid: false, value: number, issue: 'invalid_checksum' };
  }
  return { valid: true, value: number, issue: null };
}

/**
 * stdnum.do.rnc.calc_check_digit: weights 7,9,8,6,5,4,3,2 over the first
 * eight digits, then `(10 - sum % 11) % 9 + 1`.
 */
export function doRncCheckDigit(number: string): string {
  const weights = [7, 9, 8, 6, 5, 4, 3, 2] as const;
  const check =
    [...compact(number)]
      .slice(0, 8)
      .reduce((sum, digit, index) => sum + (weights[index] as number) * Number(digit), 0) % 11;
  return String(((10 - check) % 9) + 1);
}

/**
 * stdnum.do.rnc.validate: digits, whitelist, 9 digits, then the check digit.
 * As in stdnum, a whitelisted number skips length and checksum.
 */
export function validateDoRnc(value: string): DoIdentifierValidation {
  const number = compact(value);
  if (!DIGITS.test(number)) return { valid: false, value: number, issue: 'invalid_format' };
  if (RNC_WHITELIST.has(number)) return { valid: true, value: number, issue: null };
  if (number.length !== 9) return { valid: false, value: number, issue: 'invalid_length' };
  if (doRncCheckDigit(number) !== number[8]) {
    return { valid: false, value: number, issue: 'invalid_checksum' };
  }
  return { valid: true, value: number, issue: null };
}

/** One additional-identifier metadata entry (stdnum validator omitted). */
export interface DoIdentifierMetadata {
  readonly sequence: number;
  readonly label: string;
  readonly help: string;
  readonly placeholder: string;
  readonly category: string;
  readonly validate: (value: string) => DoIdentifierValidation;
  readonly countries: readonly string[];
}

/**
 * DO_ADDITIONAL_IDENTIFIERS_METADATA (partner_identifiers.py:8-18). The lazy
 * translation is not modelled: the English source strings are returned.
 */
export const DO_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<Record<string, DoIdentifierMetadata>> =
  Object.freeze({
    DO_CEDULA: {
      sequence: 2,
      label: 'Cédula',
      help: 'Dominican Republic personal identification number.',
      placeholder: '00113918205',
      category: 'CN',
      validate: validateDoCedula,
      countries: ['DO'],
    },
  });

/**
 * `_get_all_additional_identifiers_metadata` (res_partner.py:10-12):
 * `{**super(), **DO_ADDITIONAL_IDENTIFIERS_METADATA}`, the DO entries
 * overriding base entries of the same key.
 */
export function additionalIdentifiersMetadata(
  base: Readonly<Record<string, DoIdentifierMetadata>> = {},
): Readonly<Record<string, DoIdentifierMetadata>> {
  return { ...base, ...DO_ADDITIONAL_IDENTIFIERS_METADATA };
}

/**
 * `_get_portal_additional_identifiers_whitelist` (res_partner.py:14-19):
 * the base whitelist, plus DO_CEDULA only when both the company's fiscal
 * country and the partner country are DO. Returns a new set.
 */
export function portalAdditionalIdentifiersWhitelist(input: {
  readonly base?: ReadonlySet<string>;
  readonly companyFiscalCountryCode?: string | null;
  readonly partnerCountryCode?: string | null;
}): ReadonlySet<string> {
  const whitelist = new Set(input.base ?? []);
  if (input.companyFiscalCountryCode === 'DO' && input.partnerCountryCode === 'DO') {
    whitelist.add('DO_CEDULA');
  }
  return whitelist;
}

/**
 * `_l10n_do_has_rnc` (res_partner.py:21-26): whether the partner has a
 * DO_RNC identifier. DO_RNC metadata is not defined by this addon, so the
 * caller supplies the partner's identifier map.
 */
export function hasRnc(identifiers: Readonly<Record<string, string | null | undefined>>): boolean {
  return Boolean(identifiers.DO_RNC);
}

import { SgError } from './errors';

/**
 * Singapore UEN validation, ported from python-stdnum stdnum/sg/uen.py as
 * Odoo 20 calls it through odoo/tools/partner_identifier_validation.py:57-72.
 *
 * Three formats (stdnum docstring): Business (ROB) 8 digits + check letter,
 * Local Company (ROC) 9 digits + check letter (first four digits are the
 * year), and other entities: R/S/T + 2-digit year + entity type + 4 digits +
 * check letter. Odoo's wrapper additionally accepts the Peppol scheme 0195
 * prefixes: SGUEN/SGUXN wrap a UEN whose remainder is validated, while
 * SGTST, SGGST and XXUID (XX an ISO country code) are taken as they are.
 *
 * Gaps: stdnum's Unicode character folding in clean() is not ported (plain
 * trim + uppercase only), and the Local Company year check reads the wall
 * clock unless currentYear is given, exactly like the stdnum source.
 */

const OTHER_UEN_ENTITY_TYPES: ReadonlySet<string> = new Set([
  'CC',
  'CD',
  'CH',
  'CL',
  'CM',
  'CP',
  'CS',
  'CX',
  'DP',
  'FB',
  'FC',
  'FM',
  'FN',
  'GA',
  'GB',
  'GS',
  'HS',
  'LL',
  'LP',
  'MB',
  'MC',
  'MD',
  'MH',
  'MM',
  'MQ',
  'NB',
  'NR',
  'PA',
  'PB',
  'PF',
  'RF',
  'RP',
  'SM',
  'SS',
  'TC',
  'TU',
  'VH',
  'XL',
]);

/** Odoo's SG_PEPPOL_PREFIX_RE (partner_identifier_validation.py:25), fullmatch form. */
const SG_PEPPOL_PREFIX_RE = /^(?:(SGUEN|SGUXN)|(SGTST|SGGST|[A-Z]{2}UID))$/;

const ASCII_DIGITS = /^[0-9]+$/;
const ASCII_ALPHA = /^[A-Za-z]$/;

/** stdnum compact(): clean() then upper(); clean() here is trim only. */
export function compactSgUen(value: string): string {
  return value.trim().toUpperCase();
}

const isDigits = (value: string): boolean => ASCII_DIGITS.test(value);

/** Business (ROB) check letter (stdnum calc_business_check_digit). */
export function calcSgBusinessCheckDigit(number: string): string {
  const compact = compactSgUen(number);
  const weights = [10, 4, 9, 3, 8, 2, 7, 1];
  let total = 0;
  for (let i = 0; i < weights.length; i += 1) {
    total += Number(compact[i]) * (weights[i] as number);
  }
  return 'XMKECAWLJDB'[total % 11] as string;
}

/** Local Company (ROC) check letter (stdnum calc_local_company_check_digit). */
export function calcSgLocalCompanyCheckDigit(number: string): string {
  const compact = compactSgUen(number);
  const weights = [10, 8, 6, 4, 9, 7, 5, 3, 1];
  let total = 0;
  for (let i = 0; i < weights.length; i += 1) {
    total += Number(compact[i]) * (weights[i] as number);
  }
  return 'ZKCMDNERGWH'[total % 11] as string;
}

/** Other-entity check letter (stdnum calc_other_check_digit). */
export function calcSgOtherCheckDigit(number: string): string {
  const compact = compactSgUen(number);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWX0123456789';
  const weights = [4, 3, 5, 3, 10, 2, 2, 5, 7];
  let total = 0;
  for (let i = 0; i < weights.length; i += 1) {
    total += alphabet.indexOf(compact[i] as string) * (weights[i] as number);
  }
  return alphabet[(total - 5) % 11] as string;
}

export interface SgUenOptions {
  /** Year used by the ROC and T-prefix checks; defaults to the current year like the stdnum source. */
  readonly currentYear?: number;
}

/**
 * stdnum sg_uen.validate(): returns the compacted number or throws SgError
 * with the stdnum exception name as code.
 */
export function validateSgUen(value: string, options: SgUenOptions = {}): string {
  const number = compactSgUen(value);
  if (number.length !== 9 && number.length !== 10) {
    throw new SgError('invalid_length', `invalid_length: ${number}`);
  }
  if (number.length === 9) return validateSgUenBusiness(number);
  if (isDigits(number[0] as string)) return validateSgUenLocalCompany(number, options);
  return validateSgUenOther(number, options);
}

/** stdnum sg_uen.is_valid(). */
export function isSgUenValid(value: string, options: SgUenOptions = {}): boolean {
  try {
    return validateSgUen(value, options) !== '';
  } catch {
    return false;
  }
}

function validateSgUenBusiness(number: string): string {
  if (!isDigits(number.slice(0, -1))) {
    throw new SgError('invalid_format', `invalid_format: ${number}`);
  }
  if (!ASCII_ALPHA.test(number.slice(-1))) {
    throw new SgError('invalid_format', `invalid_format: ${number}`);
  }
  if (number.slice(-1) !== calcSgBusinessCheckDigit(number)) {
    throw new SgError('invalid_checksum', `invalid_checksum: ${number}`);
  }
  return number;
}

function validateSgUenLocalCompany(number: string, options: SgUenOptions): string {
  if (!isDigits(number.slice(0, -1))) {
    throw new SgError('invalid_format', `invalid_format: ${number}`);
  }
  const currentYear = String(options.currentYear ?? new Date().getFullYear());
  if (number.slice(0, 4) > currentYear) {
    throw new SgError('invalid_component', `invalid_component: ${number}`);
  }
  if (number.slice(-1) !== calcSgLocalCompanyCheckDigit(number)) {
    throw new SgError('invalid_checksum', `invalid_checksum: ${number}`);
  }
  return number;
}

function validateSgUenOther(number: string, options: SgUenOptions): string {
  if (!['R', 'S', 'T'].includes(number[0] as string)) {
    throw new SgError('invalid_component', `invalid_component: ${number}`);
  }
  if (!isDigits(number.slice(1, 3))) {
    throw new SgError('invalid_format', `invalid_format: ${number}`);
  }
  const currentYear = String(options.currentYear ?? new Date().getFullYear());
  if (number[0] === 'T' && number.slice(1, 3) > currentYear.slice(2)) {
    throw new SgError('invalid_component', `invalid_component: ${number}`);
  }
  if (!OTHER_UEN_ENTITY_TYPES.has(number.slice(3, 5))) {
    throw new SgError('invalid_component', `invalid_component: ${number}`);
  }
  if (!isDigits(number.slice(5, -1))) {
    throw new SgError('invalid_format', `invalid_format: ${number}`);
  }
  if (number.slice(-1) !== calcSgOtherCheckDigit(number)) {
    throw new SgError('invalid_checksum', `invalid_checksum: ${number}`);
  }
  return number;
}

/**
 * Odoo sg_uen_validate (partner_identifier_validation.py:57-72): a plain UEN,
 * or a Peppol 0195 prefix wrapping one. Only the UEN prefixes validate their
 * remainder; test and universal identifiers are returned as they are.
 */
export function validateSgUenIdentifier(value: string, options: SgUenOptions = {}): string {
  try {
    return validateSgUen(value, options);
  } catch (error) {
    if (!(error instanceof SgError)) throw error;
    const prefix = value.slice(0, 5).toUpperCase();
    const remainder = value.slice(5);
    const match = SG_PEPPOL_PREFIX_RE.exec(prefix);
    if (match?.[1]) return prefix + validateSgUen(remainder, options);
    if (match?.[2] && remainder) return prefix + remainder;
    throw error;
  }
}

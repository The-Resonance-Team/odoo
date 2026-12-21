// Pure port of the Brazilian partner identifiers.
//
// Sources: odoo-old/addons/l10n_br/tools/partner_identifiers.py,
// odoo-old/odoo/tools/partner_identifiers.py (normalization and metadata) and
// odoo-old/odoo/addons/base/models/res_partner.py:1940-1958 (check_vat_br)
// (Odoo 20 @ 67611077d3ee). ORM records, translations, logging and the VAT
// dispatch stay in the caller.

export type BrIdentifierKey = 'BR_CN' | 'BR_TIN';

/** One `_get_all_additional_identifiers_metadata` entry. */
export interface BrIdentifierMetadata {
  readonly label: string;
  readonly placeholder: string;
  readonly help: string;
  readonly category: 'CN' | 'TIN';
  readonly countries: readonly string[];
}

/**
 * `BR_ADDITIONAL_IDENTIFIERS_METADATA` (l10n_br/tools/partner_identifiers.py:7-18):
 * CPF metadata, validated by `stdnum.br.cpf.validate`.
 */
export const BR_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<Record<'BR_CN', BrIdentifierMetadata>> =
  Object.freeze({
    BR_CN: Object.freeze({
      label: 'CPF',
      placeholder: '390.533.447-05',
      help: 'Brazilian individual identification number.',
      category: 'CN' as const,
      countries: ['BR'],
    }),
  });

/** `TIN_METADATA['BR_TIN']` (odoo/tools/partner_identifiers.py:115-121): CNPJ. */
export const BR_TIN_METADATA: BrIdentifierMetadata = Object.freeze({
  label: 'CNPJ',
  placeholder: '16.727.230/0001-97',
  help: 'Brazilian company identification number. 14 digits.',
  category: 'TIN' as const,
  countries: ['BR'],
});

const VOID_IDENTIFIERS: ReadonlySet<string> = new Set(['/', 'na', 'NA', 'N/A', 'not applicable']);

/**
 * `is_identifier_void` + `normalize_identifier`
 * (odoo/tools/partner_identifiers.py:1067-1076): trim a real value; the
 * placeholders that mean "no value" normalize to null.
 */
export function normalizeIdentifier(value: string | null | undefined): string | null {
  if (!value || VOID_IDENTIFIERS.has(value)) {
    return null;
  }
  return value.trim();
}

/** `stdnum.br.cpf.compact`: remove the usual separators and trim. */
export function compactCpf(value: string): string {
  return value.replace(/[ \-.,/:]/g, '').trim();
}

function cpfCheckDigit(digits: string): string {
  let sum = 0;
  for (let index = 0; index < digits.length; index += 1) {
    sum += (digits.length + 1 - index) * Number(digits[index]);
  }
  const digit = 11 - (sum % 11);
  return String(digit >= 10 ? 0 : digit);
}

/**
 * `stdnum.br.cpf.validate` as Odoo calls it for `BR_CN`
 * (l10n_br/tools/partner_identifiers.py:2,13): 11 digits, not all equal and
 * both verifier digits matching.
 */
export function isValidCpf(value: string): boolean {
  const number = compactCpf(value);
  if (number.length !== 11 || !/^\d+$/.test(number)) {
    return false;
  }
  if (number === number[0]?.repeat(11)) {
    return false;
  }
  return number.slice(9) === cpfCheckDigit(number.slice(0, 9)) + cpfCheckDigit(number.slice(0, 10));
}

/** Odoo's `(11 - sum) % 11 % 10`, with Python's positive modulo. */
function cnpjCheckDigit(values: readonly number[], weights: readonly number[]): number {
  const sum = values.reduce((total, item, index) => total + (weights[index] ?? 0) * item, 0);
  const remainder = 11 - (sum % 11);
  return remainder >= 10 ? 0 : remainder;
}

/**
 * `check_vat_br` CNPJ branch (base/models/res_partner.py:1943-1955): remove
 * ` -` only, accept 14 alphanumeric characters (letters allowed since the
 * alphanumeric CNPJ), reject the all-zero prefix and compare both verifier
 * digits computed from `ord(char) - 48`.
 */
export function isValidCnpj(value: string): boolean {
  const vat = value
    .replace(/[ \-./]/g, '')
    .trim()
    .toUpperCase();
  if (vat.startsWith('000000000000') || vat.length !== 14) {
    return false;
  }
  if (!/^[\dA-Z]+$/.test(vat)) {
    return false;
  }
  const values = [...vat.slice(0, 12)].map((char) => char.charCodeAt(0) - 48);
  const firstWeights = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const first = cnpjCheckDigit(values, firstWeights);
  values.push(first);
  const secondWeights = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const second = cnpjCheckDigit(values, secondWeights);
  return vat.slice(12) === `${first}${second}`;
}

/**
 * `check_vat_br` (base/models/res_partner.py:1942-1958): a Brazilian VAT
 * number is a valid CPF or a valid CNPJ.
 */
export function checkBrVat(value: string): boolean {
  return isValidCpf(value) || isValidCnpj(value);
}

/** `_validate_identifier` result (base/models/res_partner.py:1585-1628). */
export interface BrIdentifierValidation {
  readonly valid: boolean;
  readonly value: string | null;
  readonly example: string | null;
}

/**
 * `_validate_identifier` for the two Brazilian keys
 * (base/models/res_partner.py:1585-1628): normalizes, runs the CPF or
 * CNPJ/CPF check and applies `validation` = false | 'error' | 'setnull'.
 *
 * `BR_CN` returns the compacted CPF on success (stdnum behavior);
 * `BR_TIN` returns the normalized input unchanged. An invalid value raises an
 * Error for 'error' and returns null for 'setnull'.
 */
export function validateIdentifier(
  key: BrIdentifierKey,
  value: string | null | undefined,
  validation: false | 'error' | 'setnull' = false,
): BrIdentifierValidation {
  const normalized = normalizeIdentifier(value);
  if (!normalized) {
    return { valid: true, value: normalized, example: null };
  }
  const metadata = key === 'BR_CN' ? BR_ADDITIONAL_IDENTIFIERS_METADATA.BR_CN : BR_TIN_METADATA;
  const example = metadata.placeholder;
  const valid = key === 'BR_CN' ? isValidCpf(normalized) : checkBrVat(normalized);
  let resultValue: string | null = valid && key === 'BR_CN' ? compactCpf(normalized) : normalized;
  if (!valid && validation === 'error') {
    const exampleText = example ? `\nExample: ${example}` : '';
    throw new Error(`Invalid identifier: ${normalized} (${metadata.label}).${exampleText}`);
  }
  if (!valid && validation === 'setnull') {
    resultValue = null;
  }
  return { valid, value: resultValue, example };
}

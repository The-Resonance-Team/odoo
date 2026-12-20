// Pure port of the Peru partner identification rules and the SUNAT document
// numbers they report.
//
// Source: odoo-old/addons/l10n_pe/tools/partner_identifiers.py:8-89,
// addons/l10n_pe/models/res_partner.py:37-65 and
// odoo/tools/partner_identifiers.py:56-59 (TIN_CATEGORIES) in Odoo 20 at
// commit 67611077d3ee. The DNI/RUC check-digit algorithms are python-stdnum's
// stdnum/pe/cui.py and stdnum/pe/ruc.py, which Odoo imports as `pe_cui`.
// ORM fields, compute wiring, the JSON storage and lazy translations are not
// ported.

import type { PeTranslatedText } from './bundle';

/** SUNAT catalog 06 codes (partner_identifiers.py:8-10). */
export const PE_RUC_SUNAT_CODE = '6';
export const PE_FOREIGN_VAT_SUNAT_CODE = '0'; // Doc. trib. no domiciliado sin RUC
export const PE_FOREIGN_ID_SUNAT_CODE = '4'; // Carnet de extranjería

/** SUNAT identification codes, catálogo 06 (partner_identifiers.py:12-25). */
export const PE_SUNAT_CODES: Readonly<Record<string, string>> = {
  PE_CPP: 'H',
  PE_DIC: 'A',
  PE_DNI: '1',
  PE_IDCR: 'B',
  PE_IN: 'D',
  PE_NDTD: '0',
  PE_PTP: 'F',
  PE_SP: 'G',
  PE_TAM: 'E',
  PE_TIN: 'C',
  PASSPORT: '7',
};

/** odoo/tools/partner_identifiers.py:56-59: categories that are tax numbers. */
export const TIN_CATEGORIES = ['TIN', 'VAT', 'GST'] as const;

/** One entry of `additional_identifiers` metadata (partner_identifiers.py:27-89). */
export interface PeAdditionalIdentifierMetadata {
  /** English source term; Odoo stores a lazy translation here. */
  readonly label: string;
  readonly help?: string;
  readonly placeholder?: string;
  readonly category: string;
  readonly countries: readonly string[];
  /** `pe_cui.validate` in Odoo, ported as validatePeDni. */
  readonly validationFunction?: (value: string) => PeDniValidation;
}

/** `PE_ADDITIONAL_IDENTIFIERS_METADATA` merged into res.partner's metadata. */
export const PE_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<
  Record<string, PeAdditionalIdentifierMetadata>
> = {
  PE_CPP: {
    label: 'License Permit Temp. Perman.',
    help: 'Carné Permiso Temp. Perman.',
    category: 'CN',
    countries: ['PE'],
  },
  PE_DIC: {
    label: 'Diplomatic Identity Card',
    help: 'Cédula Diplomática de identidad.',
    category: 'CN',
    countries: ['PE'],
  },
  PE_DNI: {
    label: 'DNI',
    help: 'National Identity Document.',
    placeholder: '40000004',
    category: 'CN',
    validationFunction: (value) => validatePeDni(value),
    countries: ['PE'],
  },
  PE_IDCR: {
    label: 'Identity document of the country of residence',
    category: 'CN',
    countries: ['PE'],
  },
  PE_IN: {
    label: 'Identification Number',
    help: 'IN - Doc Trib PP. JJ.',
    category: 'EN',
    countries: ['PE'],
  },
  PE_NDTD: {
    label: 'Non-Domiciled Tax Document',
    help: 'Document without RUC from another country.',
    category: 'EN',
    countries: ['PE'],
  },
  PE_PTP: {
    label: 'PTP',
    help: 'Temporary Residence Permit (Permiso de residencia temporal).',
    category: 'CN',
    countries: ['PE'],
  },
  PE_SP: {
    label: 'Safe Passage',
    help: 'Salvoconducto.',
    category: 'CN',
    countries: ['PE'],
  },
  PE_TAM: {
    label: 'TAM',
    help: 'Andean Immigration Card.',
    category: 'CN',
    countries: ['PE'],
  },
  PE_TIN: {
    label: 'Tax Identification Number',
    help: 'TIN - Doc Trib PP.NN.',
    category: 'CN',
    countries: ['PE'],
  },
};

/** Label of one identifier; the English source term (translations not ported). */
export function peIdentifierLabel(key: string): PeTranslatedText | null {
  const metadata = PE_ADDITIONAL_IDENTIFIERS_METADATA[key];
  return metadata ? { en_US: metadata.label } : null;
}

// --- CUI / DNI (python-stdnum stdnum/pe/cui.py) -----------------------------

const PE_DNI_WEIGHTS = [3, 2, 7, 6, 5, 4, 3, 2] as const;
const PE_DNI_CHECK_DIGITS = '65432110987';
const PE_DNI_CHECK_LETTERS = 'KJIHGFEDCBA';

const compactPeDni = (number: string): string => number.replace(/[ -]/g, '').toUpperCase();

/**
 * `calc_check_digits` (stdnum/pe/cui.py): the two possible check characters
 * (digit and letter) for the 8-digit CUI. Python's `zip(weights, number)`
 * stops at the shorter input, mirrored here.
 */
export function calcPeDniCheckDigits(number: string): string {
  const value = compactPeDni(number);
  let sum = 0;
  const length = Math.min(PE_DNI_WEIGHTS.length, value.length);
  for (let index = 0; index < length; index += 1) {
    const digit = Number(value[index]);
    if (!Number.isInteger(digit)) throw new Error(`non-digit in CUI: ${value[index]}`);
    sum += PE_DNI_WEIGHTS[index]! * digit;
  }
  const remainder = sum % 11;
  return `${PE_DNI_CHECK_DIGITS[remainder]}${PE_DNI_CHECK_LETTERS[remainder]}`;
}

export type PeDniValidation =
  | { readonly ok: true; readonly value: string }
  | {
      readonly ok: false;
      readonly error: 'invalid_length' | 'invalid_format' | 'invalid_checksum';
    };

/**
 * `validate` (stdnum/pe/cui.py): 8 digits with an optional 9th check
 * character (digit or letter). Separators are spaces and dashes.
 */
export function validatePeDni(number: string): PeDniValidation {
  const value = compactPeDni(number);
  if (value.length !== 8 && value.length !== 9) return { ok: false, error: 'invalid_length' };
  if (!/^\d{8}$/.test(value.slice(0, 8))) return { ok: false, error: 'invalid_format' };
  if (value.length > 8 && !calcPeDniCheckDigits(value).includes(value[8]!)) {
    return { ok: false, error: 'invalid_checksum' };
  }
  return { ok: true, value };
}

/** `is_valid` (stdnum/pe/cui.py). */
export function isValidPeDni(number: string): boolean {
  return validatePeDni(number).ok;
}

// --- RUC (python-stdnum stdnum/pe/ruc.py) -----------------------------------

const PE_RUC_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2] as const;
/** Company and person RUC prefixes (stdnum/pe/ruc.py validate). */
export const PE_RUC_PREFIXES = ['10', '15', '17', '20'] as const;

/** `calc_check_digit` (stdnum/pe/ruc.py): the 11th digit of a RUC. */
export function calcPeRucCheckDigit(number: string): string {
  let sum = 0;
  PE_RUC_WEIGHTS.forEach((weight, index) => {
    const digit = Number(number[index]);
    if (!Number.isInteger(digit)) throw new Error(`non-digit in RUC: ${number[index]}`);
    sum += weight * digit;
  });
  return String((11 - (sum % 11)) % 10);
}

export type PeRucValidation =
  | { readonly ok: true; readonly value: string }
  | {
      readonly ok: false;
      readonly error:
        | 'invalid_length'
        | 'invalid_format'
        | 'invalid_component'
        | 'invalid_checksum';
    };

/** `validate` (stdnum/pe/ruc.py): 11 digits, a known prefix and check digit. */
export function validatePeRuc(number: string): PeRucValidation {
  const value = number.replace(/ /g, '');
  if (value.length !== 11) return { ok: false, error: 'invalid_length' };
  if (!/^\d{11}$/.test(value)) return { ok: false, error: 'invalid_format' };
  if (!PE_RUC_PREFIXES.includes(value.slice(0, 2) as (typeof PE_RUC_PREFIXES)[number])) {
    return { ok: false, error: 'invalid_component' };
  }
  if (!value.endsWith(calcPeRucCheckDigit(value))) return { ok: false, error: 'invalid_checksum' };
  return { ok: true, value };
}

/** `is_valid` (stdnum/pe/ruc.py). */
export function isValidPeRuc(number: string): boolean {
  return validatePeRuc(number).ok;
}

// --- SUNAT identification of the invoiced partner --------------------------

/** The subset of `_get_preferred_legal_entity_identifier_vals` this addon reads. */
export interface PePreferredIdentifierVals {
  readonly key?: string;
  readonly value?: string;
  readonly category?: string;
  readonly countries?: readonly string[];
}

export interface PeSunatIdentification {
  readonly code: string;
  readonly value: string | null;
}

/**
 * `_compute_l10n_pe_sunat_identification` (res_partner.py:52-65): the
 * preferred identifier paired with its SUNAT catalog 06 code. A known
 * identifier key wins; a PE country with a tax category is a RUC; any other
 * non-tax category is a foreign id; everything else is a foreign VAT number.
 * An empty Odoo dict is passed as null or {} and is treated as false.
 */
export function computePeSunatIdentification(
  vals: PePreferredIdentifierVals | null,
): PeSunatIdentification {
  const populated = vals !== null && Object.keys(vals).length > 0;
  let code = vals?.key ? PE_SUNAT_CODES[vals.key] : undefined;
  if (!code) {
    const category = vals?.category;
    if (
      (vals?.countries ?? []).includes('PE') &&
      category !== undefined &&
      TIN_CATEGORIES.includes(category as (typeof TIN_CATEGORIES)[number])
    ) {
      code = PE_RUC_SUNAT_CODE;
    } else if (
      populated &&
      (category === undefined ||
        !TIN_CATEGORIES.includes(category as (typeof TIN_CATEGORIES)[number]))
    ) {
      code = PE_FOREIGN_ID_SUNAT_CODE;
    } else {
      code = PE_FOREIGN_VAT_SUNAT_CODE;
    }
  }
  return { code, value: vals?.value ?? null };
}

/**
 * `_get_portal_additional_identifiers_whitelist` (res_partner.py:41-48): a PE
 * fiscal company may show PASSPORT, and a PE address also shows PE_DNI.
 * The base whitelist is the caller's super() result.
 */
export function portalAdditionalIdentifiersWhitelist(input: {
  readonly base: Iterable<string>;
  readonly companyFiscalCountryCode?: string | null;
  readonly countryCode?: string | null;
}): Set<string> {
  const whitelist = new Set(input.base);
  if (input.companyFiscalCountryCode === 'PE') {
    whitelist.add('PASSPORT');
    if (input.countryCode === 'PE') whitelist.add('PE_DNI');
  }
  return whitelist;
}

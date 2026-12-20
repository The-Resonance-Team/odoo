/**
 * Dutch partner identifiers, VAT prefix handling and the SBR OB number.
 *
 * Sources:
 *   odoo-old/addons/l10n_nl/models/res_partner.py:11-31
 *     _compute/_inverse_l10n_nl_sbr_ob_nummer and the NL_OB placeholder.
 *   odoo-old/odoo/tools/partner_identifiers.py:341-349 (NL_VAT),
 *     :818-846 (NL_KVK, NL_OB, NL_OIN), :1051-1065 (prefix helpers)
 *   odoo-old/odoo/tools/partner_identifier_validation.py:12-57
 *     (KVK/OIN normalization)
 *   odoo-old/odoo/addons/base/models/res_partner.py:1586-1626
 *     (_validate_identifier) and :1700-1723 (_get/_set_additional_identifier)
 *
 * The ORM fields and their compute/inverse wiring are not ported: these
 * functions take and return plain JSON values.
 */

export type NlIdentifierKey = 'NL_VAT' | 'NL_KVK' | 'NL_OB' | 'NL_OIN';

/** One entry of Odoo's identifier metadata tables. Translations are not ported. */
export interface NlIdentifierMetadata {
  readonly sequence?: number;
  readonly scheme?: string;
  readonly label?: string;
  readonly help?: string;
  readonly placeholder?: string;
  readonly category: 'VAT' | 'EN';
  readonly countries: readonly string[] | false;
}

/** The NL entries of TIN_METADATA (partner_identifiers.py:341-349). */
export const NL_TIN_METADATA: Readonly<Record<'NL_VAT', NlIdentifierMetadata>> = {
  NL_VAT: {
    scheme: '9944',
    placeholder: 'NL123456782B90',
    category: 'VAT',
    countries: ['NL'],
  },
};

/** The NL entries of ADDITIONAL_IDENTIFIERS_METADATA (partner_identifiers.py:818-846). */
export const NL_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<
  Record<'NL_KVK' | 'NL_OB' | 'NL_OIN', NlIdentifierMetadata>
> = {
  NL_KVK: {
    sequence: 10,
    scheme: '0106',
    help: 'Dutch Chamber of Commerce registration number.',
    label: 'KVK',
    placeholder: '12345678',
    category: 'EN',
    countries: ['NL'],
  },
  NL_OB: {
    sequence: 30,
    help: 'OB-number cannot be computed from the VAT for sole proprietorships.',
    label: 'OB',
    placeholder: '123456782B90',
    category: 'VAT',
    countries: ['NL'],
  },
  NL_OIN: {
    sequence: 20,
    scheme: '0190',
    help: 'Dutch government Organisation Identification Number.',
    label: 'OIN',
    placeholder: '00000003123456780000',
    category: 'EN',
    countries: ['NL'],
  },
};

/** Every NL identifier metadata entry, TIN first. */
export const NL_IDENTIFIERS_METADATA: Readonly<Record<NlIdentifierKey, NlIdentifierMetadata>> = {
  ...NL_TIN_METADATA,
  ...NL_ADDITIONAL_IDENTIFIERS_METADATA,
};

/** The user-entered placeholders that mean "no value" (partner_identifiers.py:1068-1072). */
const VOID_IDENTIFIERS = ['/', 'na', 'NA', 'N/A', 'not applicable'];

/** normalize_identifier (partner_identifiers.py:1075-1078): void placeholders become null. */
export function normalizeNlIdentifier(value: string | null | undefined): string | null {
  if (!value || VOID_IDENTIFIERS.includes(value)) return null;
  return value.trim();
}

const NON_DIGIT = /\D/g;
const KVK = /^\d{8}$/;
const OIN = /^\d{20}$/;

function normalizeDigits(value: string): string {
  return value.replace(NON_DIGIT, '');
}

/** Odoo's _validate_identifier result shape for the NL identifiers. */
export interface NlIdentifierValidation {
  readonly valid: boolean;
  readonly value: string | null;
  readonly example: string | null;
}

/**
 * Validate one NL identifier the way _validate_identifier does
 * (res_partner.py:1586-1626). NL_KVK must be 8 digits and NL_OIN 20 digits after
 * removing non-digits; NL_OB has no validator. NL_VAT is normalized only:
 * Odoo falls back to eu_vat.validate for VAT-like values, and that stdnum
 * check is not ported (see docs/diff/l10n-nl.md).
 */
export function validateNlIdentifier(key: NlIdentifierKey, value: string): NlIdentifierValidation {
  const metadata = NL_IDENTIFIERS_METADATA[key];
  const example = metadata.placeholder ?? null;
  const normalized = normalizeNlIdentifier(value);
  if (!normalized) return { valid: true, value: null, example };
  if (key === 'NL_KVK') {
    const digits = normalizeDigits(normalized);
    return KVK.test(digits)
      ? { valid: true, value: digits, example }
      : { valid: false, value: normalized, example };
  }
  if (key === 'NL_OIN') {
    const digits = normalizeDigits(normalized);
    return OIN.test(digits)
      ? { valid: true, value: digits, example }
      : { valid: false, value: normalized, example };
  }
  return { valid: true, value: normalized, example };
}

/** get_non_prefixed_identifier('NL', value) (partner_identifiers.py:1060-1064). */
export function nlVatWithoutPrefix(vat: string): string {
  return vat.startsWith('NL') ? vat.slice(2) : vat;
}

/** Additional identifiers as stored on the partner JSON field. */
export type NlAdditionalIdentifiers = Readonly<Record<string, string>>;

/** _compute_l10n_nl_sbr_ob_nummer (l10n_nl res_partner.py:11-14). */
export function nlSbrObNumber(
  identifiers: NlAdditionalIdentifiers | null | undefined,
): string | null {
  return identifiers?.['NL_OB'] ?? null;
}

/**
 * _inverse_l10n_nl_sbr_ob_nummer through _set_additional_identifier
 * (res_partner.py:1707-1723): an empty value removes the key, otherwise the
 * normalized value is stored. NL_OB has no validator and no deduced siblings.
 */
export function setNlSbrObNumber(
  identifiers: NlAdditionalIdentifiers | null | undefined,
  value: string | null | undefined,
): Record<string, string> {
  const next: Record<string, string> = { ...(identifiers ?? {}) };
  const normalized = normalizeNlIdentifier(value);
  if (!normalized) {
    delete next['NL_OB'];
  } else {
    next['NL_OB'] = normalized;
  }
  return next;
}

/** One identifier metadata entry as the placeholder helper reads it. */
export interface NlObMetadataEntry {
  readonly placeholder?: string;
  readonly [key: string]: unknown;
}

/** An identifier metadata map such as available_additional_identifiers_metadata. */
export type NlIdentifierMetadataMap = Readonly<Record<string, NlObMetadataEntry>>;

/**
 * _compute_available_additional_identifiers_metadata (l10n_nl
 * res_partner.py:20-31): when NL_OB is offered and the partner has a VAT, its
 * placeholder becomes the VAT without the NL prefix. A vat of 'NL' yields an
 * empty placeholder and leaves the metadata unchanged.
 */
export function nlObPlaceholderMetadata(
  metadata: NlIdentifierMetadataMap | null | undefined,
  vat: string | null | undefined,
): NlIdentifierMetadataMap | null | undefined {
  if (!metadata || !('NL_OB' in metadata) || !vat) return metadata;
  const nonPrefixed = nlVatWithoutPrefix(vat);
  if (!nonPrefixed) return metadata;
  return {
    ...metadata,
    NL_OB: { ...metadata['NL_OB'], placeholder: nonPrefixed },
  };
}

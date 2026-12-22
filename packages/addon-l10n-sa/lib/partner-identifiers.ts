import { SaError } from './errors';

/**
 * Saudi partner identifier behavior:
 * - metadata and company schemes from l10n_sa/tools/partner_identifiers.py:6-99
 * - res.partner methods from l10n_sa/models/res_partner.py:11-100
 * - normalize_identifier from odoo/tools/partner_identifiers.py:1074-1076
 *
 * The Odoo metadata values are LazyTranslate objects; this port keeps the
 * English source strings only. In the pinned schema the additional identifiers
 * column is Partner.additionalIds (mapped to additional_ids).
 */

export interface SaIdentifierMetadata {
  readonly placeholder?: string;
  readonly help: string;
  readonly label: string;
  readonly category?: string;
  readonly countries: readonly string[];
  readonly sequence: number;
}

export type SaIdentifierMetadataMap = Readonly<Record<string, SaIdentifierMetadata>>;

export type SaAdditionalIdentifiers = Readonly<Record<string, string>>;

/** partner_identifiers.py:6: schemes that make a Saudi partner a company. */
export const COMPANY_SCHEMES: ReadonlySet<string> = new Set([
  'SA_CRN',
  'SA_MOM',
  'SA_MLS',
  'SA_700',
  'SA_SAG',
  'SA_OTH',
]);

const SA: readonly string[] = ['SA'];

/** partner_identifiers.py:8-99, key order preserved. */
export const SA_ADDITIONAL_IDENTIFIERS_METADATA: SaIdentifierMetadataMap = {
  SA_TIN: {
    placeholder: '3002707692 [Tax identification number]',
    help: 'Saudi Arabia Tax Identification Number',
    label: 'Tax Identification Number',
    category: 'TIN',
    countries: SA,
    sequence: 10,
  },
  SA_CRN: {
    placeholder: '1010123456',
    help: 'Saudi Arabia Commercial Registration Number',
    label: 'Commercial Registration Number',
    category: 'EN',
    countries: SA,
    sequence: 11,
  },
  SA_MOM: {
    placeholder: 'MOMRAH License Number',
    help: 'Saudi Arabia MOMRAH License Number',
    label: 'MOMRAH License',
    countries: SA,
    sequence: 12,
  },
  SA_MLS: {
    placeholder: 'MHRSD License Number',
    help: 'Saudi Arabia MHRSD License Number',
    label: 'MHRSD License',
    countries: SA,
    sequence: 13,
  },
  SA_700: {
    placeholder: '7001234567',
    help: 'Saudi Arabia 700 Number',
    label: '700 Number',
    countries: SA,
    sequence: 14,
  },
  SA_SAG: {
    placeholder: 'MISA License Number',
    help: 'Saudi Arabia MISA License Number',
    label: 'MISA License',
    countries: SA,
    sequence: 15,
  },
  SA_NAT: {
    placeholder: '1099123456',
    help: 'Saudi Arabia National ID Number',
    label: 'National ID',
    countries: SA,
    sequence: 16,
  },
  SA_GCC: {
    placeholder: 'GCC ID Number',
    help: 'Saudi Arabia GCC ID Number',
    label: 'GCC ID',
    countries: SA,
    sequence: 17,
  },
  SA_IQA: {
    placeholder: 'Iqama ID Number',
    help: 'Saudi Arabia Iqama ID Number',
    label: 'Iqama Number',
    countries: SA,
    sequence: 18,
  },
  SA_PAS: {
    placeholder: 'A00012345',
    help: 'Saudi Arabia Passport ID Number',
    label: 'Passport ID',
    countries: SA,
    sequence: 19,
  },
  SA_OTH: {
    placeholder: 'Other ID Number',
    help: 'Saudi Arabia Other ID Number',
    label: 'Other ID',
    countries: SA,
    sequence: 20,
  },
};

/** The user-entered placeholders that mean "no value" (partner_identifiers.py:1067-1071). */
export function isVoidIdentifier(identifier: string | null | undefined): boolean {
  if (!identifier) return true;
  return ['/', 'na', 'NA', 'N/A', 'not applicable'].includes(identifier);
}

/** partner_identifiers.py:1074-1076: trim, or null for a void placeholder. */
export function normalizeIdentifier(value: string | null | undefined): string | null {
  if (!value || isVoidIdentifier(value)) return null;
  return value.trim();
}

/** _l10n_sa_get_tin_from_vat (res_partner.py:63-67): the first 10 VAT digits. */
export function tinFromVat(vat: string | null | undefined): string | null {
  const normalized = normalizeIdentifier(vat);
  return normalized ? normalized.slice(0, 10) : null;
}

/**
 * _onchange_populate_sa_tin_from_vat (res_partner.py:69-79): fills an empty
 * SA_TIN from the VAT. Returns the new identifiers, or null when Odoo would not
 * write (SA_TIN absent, already set, or no VAT).
 */
export function populateSaTinFromVat(input: {
  readonly vat: string | null | undefined;
  readonly additionalIdentifiers: SaAdditionalIdentifiers | null | undefined;
}): SaAdditionalIdentifiers | null {
  const identifiers = input.additionalIdentifiers ?? {};
  if (!('SA_TIN' in identifiers) || identifiers.SA_TIN) return null;
  const tin = tinFromVat(input.vat);
  if (!tin) return null;
  return { ...identifiers, SA_TIN: tin };
}

/** _get_all_additional_identifiers_metadata (res_partner.py:81-85). */
export function getAllAdditionalIdentifiersMetadata(
  base: SaIdentifierMetadataMap = {},
): SaIdentifierMetadataMap {
  return { ...base, ...SA_ADDITIONAL_IDENTIFIERS_METADATA };
}

/**
 * _compute_available_additional_identifiers_metadata (res_partner.py:11-35)
 * after super() has set availableMetadata:
 * - a Saudi partner keeps only the Saudi schemes already in use;
 * - a partner of a Saudi company but not Saudi itself also gets SA_OTH.
 * The translation step is identity here (English strings).
 */
export function filterAvailableSaMetadata(input: {
  readonly availableMetadata: SaIdentifierMetadataMap;
  readonly allMetadata: SaIdentifierMetadataMap;
  readonly partnerCountryCode: string | null;
  readonly companyCountryCode: string | null;
  readonly additionalIdentifiers: SaAdditionalIdentifiers | null | undefined;
}): SaIdentifierMetadataMap {
  const { availableMetadata, allMetadata, partnerCountryCode, companyCountryCode } = input;
  const identifiers = input.additionalIdentifiers ?? {};
  const isSa = (metadata: SaIdentifierMetadata): boolean => metadata.countries.includes('SA');
  if (partnerCountryCode === 'SA' && Object.keys(availableMetadata).length > 0) {
    const inUse = Object.keys(identifiers).filter((key) => {
      const metadata = availableMetadata[key];
      return metadata !== undefined && isSa(metadata);
    });
    if (inUse.length === 0) return availableMetadata;
    return Object.fromEntries(
      Object.entries(availableMetadata).filter(
        ([key, value]) => !isSa(value) || inUse.includes(key),
      ),
    );
  }
  if (companyCountryCode === 'SA' && partnerCountryCode !== 'SA') {
    const saOth = allMetadata.SA_OTH;
    if (!saOth) return availableMetadata;
    return { ...availableMetadata, SA_OTH: saOth };
  }
  return availableMetadata;
}

/**
 * _compute_is_company (res_partner.py:37-61): true when a Saudi commercial
 * partner without VAT carries a company scheme, or a non-Saudi commercial
 * partner carries SA_OTH. Null means super() decides.
 */
export function isCompanyFromIdentifiers(input: {
  readonly countryCode: string | null;
  readonly isCommercialPartner: boolean;
  readonly hasVat: boolean;
  readonly additionalIdentifiers: SaAdditionalIdentifiers | null | undefined;
}): true | null {
  const identifiers = input.additionalIdentifiers ?? {};
  const saCompany =
    input.countryCode === 'SA' &&
    input.isCommercialPartner &&
    !input.hasVat &&
    Object.entries(identifiers).some(([key, value]) => COMPANY_SCHEMES.has(key) && Boolean(value));
  const foreignCompany =
    input.countryCode !== 'SA' && input.isCommercialPartner && Boolean(identifiers.SA_OTH);
  return saCompany || foreignCompany ? true : null;
}

/**
 * _clean_additional_identifiers (res_partner.py:87-100) after super(): only one
 * Saudi identifier may be set at a time. Throws Odoo's ValidationError message.
 */
export function assertSingleSaIdentifier(
  identifiers: SaAdditionalIdentifiers | null | undefined,
  metadata: SaIdentifierMetadataMap = SA_ADDITIONAL_IDENTIFIERS_METADATA,
): void {
  if (!identifiers || Object.keys(identifiers).length === 0) return;
  const saKeys = Object.keys(identifiers).filter((key) =>
    (metadata[key]?.countries ?? []).includes('SA'),
  );
  if (saKeys.length > 1) {
    throw new SaError(
      'validation',
      'multiple_sa_identifiers',
      'Only one Saudi Arabia identifier can be set at a time.',
    );
  }
}

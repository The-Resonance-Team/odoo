import { isValidRut } from './rut';

/** One choice of the l10n_cl_sii_taxpayer_type selection (res_partner.py:11-19). */
export interface ClSelectionOption {
  readonly value: string;
  readonly label: string;
}

export const SII_TAXPAYER_TYPES: readonly ClSelectionOption[] = [
  { value: '1', label: 'VAT Affected (1st Category)' },
  { value: '2', label: 'Fees Receipt Issuer (2nd category)' },
  { value: '3', label: 'End Consumer' },
  { value: '4', label: 'Foreigner' },
];

/** The selection's help text (res_partner.py:17-23). */
export const SII_TAXPAYER_TYPE_HELP =
  '1 - VAT Affected (1st Category) (Most of the cases)\n' +
  '2 - Fees Receipt Issuer (Applies to suppliers who issue fees receipt)\n' +
  '3 - End consumer (only receipts)\n' +
  '4 - Foreigner';

/** One entry of the additional identifiers metadata (base partner mixin). */
export interface ClAdditionalIdentifierMetadata {
  readonly label: string;
  readonly help: string;
  readonly placeholder: string;
  readonly category: string;
  readonly countries: readonly string[];
  readonly validationFunction: (value: string) => boolean;
}

/**
 * tools/partner_identifiers.py:8-16 CL_ADDITIONAL_IDENTIFIERS_METADATA: the
 * Chilean RUN identifier, validated with the RUT algorithm. The `_lt` lazy
 * translations are not modelled; the English source strings are kept.
 */
export const CL_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<
  Record<string, ClAdditionalIdentifierMetadata>
> = {
  CL_RUN: {
    label: 'RUN',
    help: 'Chilean national ID number.',
    placeholder: '12345678-5',
    category: 'CN',
    countries: ['CL'],
    validationFunction: isValidRut,
  },
};

/**
 * res_partner.py:27-29 `_get_all_additional_identifiers_metadata`: the CL
 * identifiers override a base entry with the same key and add the others.
 */
export function allAdditionalIdentifiersMetadata<T extends Readonly<Record<string, unknown>>>(
  base: T,
): T & typeof CL_ADDITIONAL_IDENTIFIERS_METADATA {
  return { ...base, ...CL_ADDITIONAL_IDENTIFIERS_METADATA };
}

/** res_partner.py:31-32 `_commercial_fields`: the taxpayer type is commercial. */
export function commercialFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'l10n_cl_sii_taxpayer_type'];
}

/** Label of a taxpayer type value, or undefined for an unknown value. */
export function taxpayerTypeLabel(value: string | null | undefined): string | undefined {
  return SII_TAXPAYER_TYPES.find((option) => option.value === value)?.label;
}

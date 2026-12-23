// Pure port of the Chile partner/company fields and identifier metadata.
//
// Sources: odoo-old/addons/l10n_cl/models/res_partner.py:11-32 and
// tools/partner_identifiers.py:8-18.

/** One value of `l10n_cl_sii_taxpayer_type` (res_partner.py:11-23). */
export interface ClTaxpayerType {
  readonly value: '1' | '2' | '3' | '4';
  readonly label: string;
  readonly help: string;
}

/**
 * The four SII taxpayer types, in source order. The selection's `string` is
 * 'Taxpayer Type' and its help text is the four-line description below.
 */
export const CL_TAXPAYER_TYPES: readonly ClTaxpayerType[] = [
  {
    value: '1',
    label: 'VAT Affected (1st Category)',
    help: '1 - VAT Affected (1st Category) (Most of the cases)',
  },
  {
    value: '2',
    label: 'Fees Receipt Issuer (2nd category)',
    help: '2 - Fees Receipt Issuer (Applies to suppliers who issue fees receipt)',
  },
  { value: '3', label: 'End Consumer', help: '3 - End consumer (only receipts)' },
  { value: '4', label: 'Foreigner', help: '4 - Foreigner' },
] as const;

export const CL_TAXPAYER_TYPE_HELP = CL_TAXPAYER_TYPES.map((type) => type.help).join('\n');

/** The additional identifier metadata of CL_RUN (partner_identifiers.py:8-18). */
export interface ClAdditionalIdentifier {
  readonly label: string;
  readonly help: string;
  readonly placeholder: string;
  readonly category: 'CN';
  /** The stdnum validator this port implements as validateRut (partner_identifiers.py:15). */
  readonly validation: 'rut';
  readonly countries: readonly string[];
}

export const CL_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<
  Record<'CL_RUN', ClAdditionalIdentifier>
> = {
  CL_RUN: {
    label: 'RUN',
    help: 'Chilean national ID number.',
    placeholder: '12345678-5',
    category: 'CN',
    validation: 'rut',
    countries: ['CL'],
  },
};

/**
 * `_commercial_fields` (res_partner.py:31-32): the taxpayer type is a
 * commercial field, appended after the base module's list.
 */
export function commercialFields(base: readonly string[]): readonly string[] {
  return [...base, 'l10n_cl_sii_taxpayer_type'];
}

/**
 * `_get_all_additional_identifiers_metadata` (res_partner.py:27-29):
 * the base metadata with CL_RUN merged over it (CL_RUN wins a duplicate).
 */
export function allAdditionalIdentifiersMetadata(
  base: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  return { ...base, ...CL_ADDITIONAL_IDENTIFIERS_METADATA };
}

/** The taxpayer type row for a stored selection value, or undefined. */
export function taxpayerType(value: string | null | undefined): ClTaxpayerType | undefined {
  return CL_TAXPAYER_TYPES.find((type) => type.value === value);
}

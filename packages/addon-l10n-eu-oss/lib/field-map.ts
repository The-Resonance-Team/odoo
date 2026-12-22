/**
 * Country-specific `account.tax` fields for OSS taxes, ported from Odoo 20
 * `l10n_eu_oss`.
 *
 * Odoo: `EU_FIELD_MAP` in `odoo-old/addons/l10n_eu_oss/models/eu_field_map.py:4-22`.
 * Keys are chart template names; values are `account.tax` field -> value pairs
 * applied to the foreign OSS tax.
 */

/** Chart template -> account.tax field values for the created OSS tax. */
export const EU_FIELD_MAP: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  es_assec: {
    l10n_es_type: 'no_sujeto_loc',
    l10n_es_applicability: '01',
    l10n_es_regime_code: '17',
  },
  es_common: {
    l10n_es_type: 'no_sujeto_loc',
    l10n_es_applicability: '01',
    l10n_es_regime_code: '17',
  },
  es_full: {
    l10n_es_type: 'no_sujeto_loc',
    l10n_es_applicability: '01',
    l10n_es_regime_code: '17',
  },
  es_pymes: {
    l10n_es_type: 'no_sujeto_loc',
    l10n_es_applicability: '01',
    l10n_es_regime_code: '17',
  },
};

/**
 * The `extra_fields` of `_map_eu_taxes`: EU_FIELD_MAP for the chart template,
 * filtered to fields that exist on `account.tax`.
 * Source: `res_company.py:242-253`.
 */
export function countrySpecificTaxFields(
  chartTemplate: string | null | undefined,
  availableTaxFields: Iterable<string>,
): Record<string, string> {
  const available = new Set(availableTaxFields);
  const fields = (chartTemplate ? EU_FIELD_MAP[chartTemplate] : undefined) ?? {};
  return Object.fromEntries(Object.entries(fields).filter(([field]) => available.has(field)));
}

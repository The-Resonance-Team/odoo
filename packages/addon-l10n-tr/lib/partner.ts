/**
 * Pure partner helpers of l10n_tr res.partner extensions
 * (odoo-old/addons/l10n_tr/models/res_partner.py).
 */

/** One entry of res.partner.available_additional_identifiers_metadata. */
export interface TrAdditionalIdentifierMetadata {
  /** Countries the identifier is available for; false means globally available. */
  readonly countries?: readonly string[] | false;
  readonly [key: string]: unknown;
}

/**
 * The TR branch of _compute_available_additional_identifiers_metadata
 * (res_partner.py:14-24): for a Turkish partner keep only identifiers whose
 * countries include TR, dropping globally available ones such as DUNS.
 * Other countries and empty metadata are returned unchanged.
 */
export function filterTrAdditionalIdentifiers<T extends TrAdditionalIdentifierMetadata>(
  metadata: Readonly<Record<string, T>> | null | undefined,
  countryCode: string | null,
): Readonly<Record<string, T>> | null {
  if (!metadata) return null;
  if (countryCode !== 'TR') return metadata;
  const filtered: Record<string, T> = {};
  for (const [key, value] of Object.entries(metadata)) {
    const countries = value.countries;
    if (countries && countries.includes('TR')) filtered[key] = value;
  }
  return filtered;
}

export interface TrTaxOfficeDisplayOptions {
  /** res.partner context `show_address`. */
  readonly showAddress?: boolean;
  /** res.partner context `formatted_display_name`: the name is already formatted. */
  readonly formattedDisplayName?: boolean;
}

/**
 * The TR branch of _compute_display_name (res_partner.py:26-36): only with
 * show_address, and only when the name is not already formatted, a partner
 * that has a tax office gets "\n<tax office name>" appended. A null office
 * name means the partner has no tax office (Odoo filters those out first);
 * an existing office with an empty name is not modelled.
 */
export function withTrTaxOfficeDisplayName(
  displayName: string,
  officeName: string | null,
  options: TrTaxOfficeDisplayOptions = {},
): string {
  if (!options.showAddress || options.formattedDisplayName) return displayName;
  if (!officeName) return displayName;
  return `${displayName}\n${officeName}`;
}

/**
 * _get_tax_office_missing_message (res_partner.py:38-44): the English source
 * of the translated message when no tax office is set, else null.
 */
export function taxOfficeMissingMessage(
  taxOfficeId: bigint | number | null | undefined,
): string | null {
  return taxOfficeId ? null : 'The Turkish Tax Office field must be filled';
}

/**
 * _get_tax_office_name (res_partner.py:46-48): the tax office name, or null
 * when the many2one is empty (Odoo returns False for a field on an empty
 * recordset).
 */
export function taxOfficeName(
  taxOffice: { readonly name: string | null } | null | undefined,
): string | null {
  return taxOffice?.name ?? null;
}

/**
 * l10n_tr.tax.office.state_code (models/l10n_tr_tax_office.py:25): a related
 * field to state_id.code, so it is exactly the state code or null.
 */
export function taxOfficeStateCode(stateCode: string | null | undefined): string | null {
  return stateCode ?? null;
}

/**
 * The view condition `invisible="country_code != 'TR'"` on the tax office
 * field (views/res_partner_views.xml, views/res_company_views.xml): the field
 * shows only for a Turkish partner/company. Odoo compares the ISO country
 * code string, so null and every other country hide it.
 */
export function isTaxOfficeFieldVisible(countryCode: string | null | undefined): boolean {
  return countryCode === 'TR';
}

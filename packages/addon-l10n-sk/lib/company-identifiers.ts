// Pure port of the l10n_sk identifier synchronization and print decisions.
//
// Source: odoo-old/addons/l10n_sk/models/res_company.py (Odoo 20 @
// 67611077d3ee:12-15), models/res_partner.py (:11-15) and the report
// templates views/report_invoice.xml, views/report_template.xml. The ORM
// inverses, the JSON column and the QWeb rendering stay in the caller.
//
// `_get_additional_identifier` / `_set_additional_identifier` come from base
// (odoo/addons/base/models/res_partner.py): the getter returns the JSON entry,
// the setter validates and normalizes the value, removes the key for a falsy
// value and deduces sibling identifiers. Validation, normalization and
// deduction are not ported; only the decisions l10n_sk makes are.

/** Additional-identifier keys this addon reads. */
export const SK_INCOME_TAX_IDENTIFIER = 'SK_TIN';
export const SK_ENTERPRISE_IDENTIFIER = 'SK_EN';

/** What `_set_additional_identifier` would do to the JSON column. */
export type SkIdentifierUpdate =
  | { readonly kind: 'none' }
  | { readonly kind: 'set'; readonly identifier: 'SK_TIN'; readonly value: string }
  | { readonly kind: 'remove'; readonly identifier: 'SK_TIN' };

/**
 * `_inverse_income_tax_id` (res_company.py:12-15): when the company's income
 * tax id differs from the partner's SK_TIN, write it back. A falsy income tax
 * id removes the identifier. Odoo's comparison is against `income_tax_id or
 * None`, so '' and unset are the same.
 */
export function skIncomeTaxIdInverse(
  currentIdentifier: string | null | undefined,
  incomeTaxId: string | null,
): SkIdentifierUpdate {
  const normalized = incomeTaxId ? incomeTaxId : null;
  if ((currentIdentifier ?? null) === normalized) return { kind: 'none' };
  if (normalized === null) return { kind: 'remove', identifier: 'SK_TIN' };
  return { kind: 'set', identifier: 'SK_TIN', value: normalized };
}

/**
 * `_inverse_additional_identifiers` (res_partner.py:11-15): for every company
 * whose partner is this one, copy a non-empty SK_TIN into income_tax_id when
 * it differs. Returns the new income tax id, or undefined when nothing is
 * written.
 */
export function skCompanyIncomeTaxIdFromIdentifier(
  identifierValue: string | null | undefined,
  currentIncomeTaxId: string | null,
): string | undefined {
  if (!identifierValue) return undefined;
  if (currentIncomeTaxId === identifierValue) return undefined;
  return identifierValue;
}

/** Invoice report: `ID:` line (report_invoice.xml:6-9, 11-14, 16-19). */
export function skInvoiceEnterpriseNumberVisible(
  enterpriseNumber: string | null | undefined,
  companyCountryCode: string | null,
): boolean {
  return Boolean(enterpriseNumber) && companyCountryCode === 'SK';
}

/** Invoice report: trade-registry line (report_invoice.xml:22-26). */
export function skInvoiceTradeRegistryVisible(
  tradeRegistry: string | null | undefined,
  companyCountryCode: string | null,
): boolean {
  return Boolean(tradeRegistry) && companyCountryCode === 'SK';
}

/** External layout: `ID:` line (report_template.xml:5-7). */
export function skLayoutEnterpriseNumberVisible(
  enterpriseNumber: string | null | undefined,
  fiscalCountryCode: string | null,
): boolean {
  return Boolean(enterpriseNumber) && fiscalCountryCode === 'SK';
}

/** External layout: `Tax ID:` line (report_template.xml:8-10). */
export function skLayoutIncomeTaxIdVisible(
  incomeTaxId: string | null | undefined,
  fiscalCountryCode: string | null,
): boolean {
  return Boolean(incomeTaxId) && fiscalCountryCode === 'SK';
}

/**
 * External layout: the folder layout hides the address-list identifiers
 * (report_template.xml:20-22) because it prints them itself, so the visible
 * set does not change (report_template.xml:24-31).
 */
export function skLayoutHideVatRegistryInAddressList(isFolderLayout: boolean): boolean {
  return isFolderLayout;
}

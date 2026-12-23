// Company-scoped search domain for a country's foreign fiscal position.
//
// Source: odoo-old/addons/l10n_eu_account_vies/models/res_country.py
// (Odoo 20 @ 67611077d3ee) and odoo-old/odoo/orm/models.py for the company
// domain.

/** One domain leaf, in Odoo's `(field, operator, value)` shape. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** `_compute_has_foreign_fiscal_position` searches with `limit=1` (res_country.py:12-16). */
export const HAS_FOREIGN_FISCAL_POSITION_LIMIT = 1;

/**
 * `_check_company_domain` (odoo/orm/models.py:3339-3349) for one company:
 * `[('company_id', 'in', [id, False])]`, or `[('company_id', '=', False)]`
 * when there is no company. The `False` member matches records without a
 * company.
 */
export function companyDomain(companyId: number | bigint | null): DomainLeaf[] {
  if (companyId === null) {
    return [['company_id', '=', false]];
  }
  return [['company_id', 'in', [companyId, false]]];
}

/**
 * `_compute_has_foreign_fiscal_position` (res_country.py:9-17): the
 * `account.fiscal.position` search domain for the current company and one
 * country, kept to the first match.
 */
export function hasForeignFiscalPositionDomain(
  companyId: number | bigint | null,
  countryId: number | bigint,
): DomainLeaf[] {
  return [
    ...companyDomain(companyId),
    ['foreign_vat', '!=', false],
    ['country_id', '=', countryId],
  ];
}

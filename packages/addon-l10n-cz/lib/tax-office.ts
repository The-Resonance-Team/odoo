import { CZ_TAX_OFFICES, type CzTaxOfficeBundleRow } from './bundle';

/**
 * Pure port of the l10n_cz.tax_office model behavior.
 *
 * Source: odoo-old/addons/l10n_cz/models/l10n_cz_tax_office.py:4-18 and
 * views/tax_office_view.xml (Odoo 20 @ 67611077d3ee). The model, its fields,
 * access rules and views stay in the ORM; the registry rows come from the
 * pinned data CSV and the helpers below decide order, uniqueness, name search
 * and the region grouping.
 */

/** `_order` (l10n_cz_tax_office.py:7). */
export const TAX_OFFICE_ORDER = 'workplace_code ASC';

/** `_rec_names_search` (l10n_cz_tax_office.py:8). */
export const TAX_OFFICE_NAME_SEARCH_FIELDS = ['workplace_code', 'name'] as const;

/** The `_workplace_code_unique` constraint message (l10n_cz_tax_office.py:15-18). */
export const TAX_OFFICE_WORKPLACE_CODE_UNIQUE_MESSAGE =
  'The territorial workplace code must be unique';

/** The action context of views/tax_office_view.xml: `{'group_by': 'region'}`. */
export const TAX_OFFICE_GROUP_BY_CONTEXT = { group_by: 'region' } as const;

/**
 * The registry in `_order` order. Odoo orders by workplace code, not by xmlid
 * or CSV line; ties keep the input order like PostgreSQL's unstable sort.
 */
export function sortedTaxOffices(
  offices: readonly CzTaxOfficeBundleRow[] = CZ_TAX_OFFICES,
): CzTaxOfficeBundleRow[] {
  return [...offices].sort((a, b) => a.workplaceCode - b.workplaceCode);
}

/** One office by its territorial workplace code, or null. */
export function taxOfficeByWorkplaceCode(
  workplaceCode: number,
  offices: readonly CzTaxOfficeBundleRow[] = CZ_TAX_OFFICES,
): CzTaxOfficeBundleRow | null {
  return offices.find((office) => office.workplaceCode === workplaceCode) ?? null;
}

/**
 * The workplace codes that would violate `_workplace_code_unique`, in
 * first-seen order. Empty for the shipped registry.
 */
export function duplicateTaxOfficeWorkplaceCodes(
  offices: readonly CzTaxOfficeBundleRow[] = CZ_TAX_OFFICES,
): number[] {
  const seen = new Set<number>();
  const duplicates: number[] = [];
  for (const office of offices) {
    if (seen.has(office.workplaceCode)) {
      if (!duplicates.includes(office.workplaceCode)) duplicates.push(office.workplaceCode);
      continue;
    }
    seen.add(office.workplaceCode);
  }
  return duplicates;
}

/**
 * One field of `_rec_names_search` as Odoo's name_search sees it: an ilike
 * over each listed field, OR-ed together. The integer workplace code is
 * compared as text. An empty term matches everything.
 */
export function taxOfficeNameSearchMatches(office: CzTaxOfficeBundleRow, term: string): boolean {
  if (term === '') return true;
  const needle = term.toLowerCase();
  return (
    String(office.workplaceCode).includes(needle) || office.name.toLowerCase().includes(needle)
  );
}

/** The offices of one region, in `_order` order (the "By region" grouping). */
export function taxOfficesByRegion(
  region: string,
  offices: readonly CzTaxOfficeBundleRow[] = CZ_TAX_OFFICES,
): CzTaxOfficeBundleRow[] {
  return sortedTaxOffices(offices.filter((office) => office.region === region));
}

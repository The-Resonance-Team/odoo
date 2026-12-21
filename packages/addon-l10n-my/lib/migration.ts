/**
 * Malaysia chart upgrade decision.
 *
 * Odoo source: addons/l10n_my/migrations/1.1/end-migrate_update_taxes.py:5-9
 * (Odoo 20 @ 67611077d3ee).
 */

/** One company row as the migration's search reads it. */
export interface MyChartCompany {
  /** `res.company.chart_template`. */
  readonly chartTemplate: string | null;
  /** `res.company.parent_path`, Odoo's ordering key. */
  readonly parentPath: string;
}

/**
 * The companies the 1.1 migration reloads, in Odoo's order:
 * `search([('chart_template', '=', 'my')], order="parent_path")`.
 *
 * Odoo then calls `account.chart.template.try_loading('my', company,
 * force_create=False)` for each; the loading itself is ORM work and is not
 * ported. String comparison matches SQL text ordering for the ASCII
 * digit-and-slash parent paths Odoo stores (under a C collation).
 */
export function companiesToReloadMyTaxes(
  companies: readonly MyChartCompany[],
): readonly MyChartCompany[] {
  return companies
    .filter((company) => company.chartTemplate === 'my')
    .sort((a, b) => (a.parentPath < b.parentPath ? -1 : a.parentPath > b.parentPath ? 1 : 0));
}

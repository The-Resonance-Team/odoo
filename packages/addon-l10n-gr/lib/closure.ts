import { GR_ACCOUNTS, GR_TAXES, type GrAccountBundleRow } from './bundle';
import { grChartTemplateDefaults } from './template-defaults';

/**
 * The account rows the Greek taxes and chart-template defaults reference, in
 * bundle (chart) order.
 *
 * Odoo resolves every repartition `account_id` and every company default by
 * xmlid at load time (account/models/chart_template.py:1347-1400 parses
 * the CSV refs, template_gr.py:18-36 names the company defaults); a
 * deployment of this bundle needs exactly those rows. The Greek account CSV
 * has no parent_id, so there is no parent-first reordering to do and the
 * closure is a filter of the bundle order.
 */
export function grTaxAccountClosure(): GrAccountBundleRow[] {
  const referenced = new Set<string>();
  for (const tax of GR_TAXES) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) referenced.add(line.accountXmlid);
    }
  }
  const defaults = grChartTemplateDefaults();
  for (const value of Object.values(defaults.company)) {
    if (value.kind === 'ref' && value.model === 'account.account') referenced.add(value.xmlid);
  }
  return GR_ACCOUNTS.filter((account) => referenced.has(account.xmlid));
}

/** The distinct account xmlids the closure contains, in closure order. */
export function grTaxAccountClosureXmlids(): string[] {
  return grTaxAccountClosure().map((account) => account.xmlid);
}

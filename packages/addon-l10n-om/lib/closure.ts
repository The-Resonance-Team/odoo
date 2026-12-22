import { OM_ACCOUNTS, OM_TAXES, type OmAccountBundleRow, type OmTaxBundleRow } from './bundle';

/**
 * Parents-first closure of the accounts the OM taxes actually reference:
 * every non-empty repartition account_id plus its parent_id ancestors,
 * computed from the bundle (never hardcoded).
 *
 * Odoo loads account.account before account.tax (TEMPLATE_MODELS,
 * addons/account/models/chart_template.py:22-30) and account.account rows are
 * a parent tree, so a tax's repartition account is only addressable once its
 * ancestors exist. This helper is the pure subset of that ordering.
 */
export function omTaxAccountClosure(
  accounts: readonly OmAccountBundleRow[] = OM_ACCOUNTS,
  taxes: readonly OmTaxBundleRow[] = OM_TAXES,
): readonly OmAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: OmAccountBundleRow[] = [];
  const seen = new Set<string>();
  const visit = (xmlid: string): void => {
    if (seen.has(xmlid)) return;
    const row = byXmlid.get(xmlid);
    if (!row) return;
    seen.add(xmlid);
    if (row.parentXmlid) visit(row.parentXmlid);
    ordered.push(row);
  };
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) visit(line.accountXmlid);
    }
  }
  return ordered;
}

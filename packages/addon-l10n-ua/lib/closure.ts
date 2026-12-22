import { UA_ACCOUNTS, UA_TAXES, type UaAccountBundleRow, type UaTaxBundleRow } from './bundle';

/**
 * Parents-first closure of the accounts the UA taxes actually reference:
 * every non-empty repartition account_id plus its parent_id ancestors,
 * computed from the bundle (never hardcoded). Odoo's chart load creates the
 * accounts a tax references before the tax itself
 * (account/models/chart_template.py TEMPLATE_MODELS order).
 */
export function uaTaxAccountClosure(
  accounts: readonly UaAccountBundleRow[] = UA_ACCOUNTS,
  taxes: readonly UaTaxBundleRow[] = UA_TAXES,
): readonly UaAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: UaAccountBundleRow[] = [];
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

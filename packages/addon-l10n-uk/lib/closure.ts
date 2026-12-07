import { UK_ACCOUNTS, UK_TAXES, type UkAccountBundleRow, type UkTaxBundleRow } from './bundle';

/**
 * Parents-first closure of the accounts the UK taxes actually reference:
 * every non-empty repartition account_id plus its parent_id ancestors,
 * computed from the bundle (never hardcoded).
 */
export function ukTaxAccountClosure(
  accounts: readonly UkAccountBundleRow[] = UK_ACCOUNTS,
  taxes: readonly UkTaxBundleRow[] = UK_TAXES,
): readonly UkAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: UkAccountBundleRow[] = [];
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

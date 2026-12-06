import { VN_ACCOUNTS, VN_TAXES, type VnAccountBundleRow, type VnTaxBundleRow } from './bundle';

/**
 * Parents-first closure of the accounts the VN taxes actually reference:
 * every non-empty repartition account_id plus its parent_id ancestors,
 * computed from the bundle (never hardcoded).
 */
export function vnTaxAccountClosure(
  accounts: readonly VnAccountBundleRow[] = VN_ACCOUNTS,
  taxes: readonly VnTaxBundleRow[] = VN_TAXES,
): readonly VnAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: VnAccountBundleRow[] = [];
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

import { CN_ACCOUNTS, CN_TAXES, type CnAccountBundleRow, type CnTaxBundleRow } from './bundle';

/**
 * Parents-first closure of the accounts the CN taxes actually reference:
 * every non-empty repartition account_id plus its parent_id ancestors,
 * computed from the bundle (never hardcoded).
 */
export function cnTaxAccountClosure(
  accounts: readonly CnAccountBundleRow[] = CN_ACCOUNTS,
  taxes: readonly CnTaxBundleRow[] = CN_TAXES,
): readonly CnAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: CnAccountBundleRow[] = [];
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

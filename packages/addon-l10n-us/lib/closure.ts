import { US_ACCOUNTS, US_TAXES, type UsAccountBundleRow, type UsTaxBundleRow } from './bundle';

/**
 * Parents-first closure of the accounts the US taxes actually reference:
 * every non-empty repartition account_id plus its parent_id ancestors,
 * computed from the bundle (never hardcoded).
 */
export function usTaxAccountClosure(
  accounts: readonly UsAccountBundleRow[] = US_ACCOUNTS,
  taxes: readonly UsTaxBundleRow[] = US_TAXES,
): readonly UsAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: UsAccountBundleRow[] = [];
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

import { UG_ACCOUNTS, UG_TAXES, type UgAccountBundleRow, type UgTaxBundleRow } from './bundle';

/**
 * The tax-reference account closure: the accounts the UG tax repartition
 * lines point at, in first-reference order. A chart loader creates these
 * before the taxes; the rest of the 124-row chart is carried for
 * auditability only.
 *
 * Mirrors the account_id resolution of _load_data's repartition lines
 * (account/models/chart_template.py `_get_tax_data`), without the ORM: the
 * caller gets bundle rows, not records.
 */
export function ugTaxAccountClosure(
  taxes: readonly UgTaxBundleRow[] = UG_TAXES,
  accounts: readonly UgAccountBundleRow[] = UG_ACCOUNTS,
): readonly UgAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((account) => [account.xmlid, account]));
  const seen = new Set<string>();
  const closure: UgAccountBundleRow[] = [];
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      const xmlid = line.accountXmlid;
      if (xmlid === null || seen.has(xmlid)) continue;
      const account = byXmlid.get(xmlid);
      if (!account) throw new Error(`unknown repartition account: ${tax.xmlid} -> ${xmlid}`);
      seen.add(xmlid);
      closure.push(account);
    }
  }
  return closure;
}

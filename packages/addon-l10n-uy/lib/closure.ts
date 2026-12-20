import { UY_ACCOUNTS, UY_TAXES, type UyAccountBundleRow } from './bundle';

/**
 * The account closure the taxes reference: every repartition account, in
 * bundle order. Mirrors the chart loader's tax dependency, which only needs
 * the accounts named by account.tax.repartition.line.account_id
 * (account/models/chart_template.py:1085-1105); nothing else is implied.
 */
export function uyTaxAccountClosure(
  taxes: readonly {
    readonly repartitionLines: readonly { readonly accountXmlid: string | null }[];
  }[] = UY_TAXES,
  accounts: readonly UyAccountBundleRow[] = UY_ACCOUNTS,
): readonly UyAccountBundleRow[] {
  const referenced = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) referenced.add(line.accountXmlid);
    }
  }
  return accounts.filter((account) => referenced.has(account.xmlid));
}

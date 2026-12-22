import { TN_ACCOUNTS, TN_TAXES, type TnAccountBundleRow, type TnTaxBundleRow } from './bundle';
import { TnDataError } from './errors';

/**
 * The account rows a TN tax deployment needs beyond the chart itself: every
 * account named by a tax repartition line (account.tax.repartition.line
 * account_id in account.tax-tn.csv), in bundle order.
 *
 * The closure is a set, not a hierarchy: the TN chart template declares no
 * parent_id, so there is no parents-first ordering to preserve. A repartition
 * line naming an account absent from the bundle throws a typed
 * `unknown_tax_account` instead of silently dropping the reference.
 */
export function tnTaxAccountClosure(
  accounts: readonly TnAccountBundleRow[] = TN_ACCOUNTS,
  taxes: readonly TnTaxBundleRow[] = TN_TAXES,
): readonly TnAccountBundleRow[] {
  const referenced = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid !== null) referenced.add(line.accountXmlid);
    }
  }
  const known = new Set(accounts.map((row) => row.xmlid));
  for (const xmlid of referenced) {
    if (!known.has(xmlid)) {
      throw new TnDataError(
        'unknown_tax_account',
        `unknown_tax_account: no account row for ${xmlid}`,
      );
    }
  }
  return accounts.filter((row) => referenced.has(row.xmlid));
}

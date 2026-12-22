import {
  KUNA_ACCOUNTS,
  KUNA_TAXES,
  type KunaAccountBundleRow,
  type KunaTaxBundleRow,
} from './bundle';
import { kunaChartTemplateDefaults } from './template-defaults';

/**
 * Accounts the Kuna chart template and taxes actually reference: every
 * repartition-line account_id of account.tax-hr_kuna.csv plus every account
 * ref of template_hr_kuna.py. Rows keep the account CSV order (RRIF code
 * order), so a caller creating them top-down sees parents before children.
 *
 * Fiscal-position account mappings are not part of this closure: they rename
 * existing accounts rather than create them. The tax report references lines
 * and tags, not accounts, so it adds nothing here either.
 */
export function kunaTemplateAccountClosure(
  accounts: readonly KunaAccountBundleRow[] = KUNA_ACCOUNTS,
  taxes: readonly KunaTaxBundleRow[] = KUNA_TAXES,
): readonly KunaAccountBundleRow[] {
  const wanted = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid !== null) wanted.add(line.accountXmlid);
    }
  }
  for (const value of Object.values(kunaChartTemplateDefaults(accounts).company)) {
    if (value.kind === 'ref' && value.model === 'account.account') wanted.add(value.xmlid);
  }
  return accounts.filter((account) => wanted.has(account.xmlid));
}

import { HR_ACCOUNTS, HR_TAXES, type HrAccountBundleRow, type HrTaxBundleRow } from './bundle';
import { hrChartTemplateDefaults } from './template-defaults';

/**
 * Accounts the HR chart template and taxes actually reference: every
 * repartition-line account_id of account.tax-hr.csv plus every account ref of
 * template_hr.py. Rows keep the account CSV order (RRIF code order), so a
 * caller creating them top-down sees parents before children.
 *
 * The tax report's account_codes expressions name code prefixes ("1407",
 * "2407"), not accounts, so they are not part of this closure.
 */
export function hrTemplateAccountClosure(
  accounts: readonly HrAccountBundleRow[] = HR_ACCOUNTS,
  taxes: readonly HrTaxBundleRow[] = HR_TAXES,
): readonly HrAccountBundleRow[] {
  const wanted = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid !== null) wanted.add(line.accountXmlid);
    }
  }
  for (const value of Object.values(hrChartTemplateDefaults(accounts, taxes).company)) {
    if (value.kind === 'ref' && value.model === 'account.account') wanted.add(value.xmlid);
  }
  return accounts.filter((account) => wanted.has(account.xmlid));
}

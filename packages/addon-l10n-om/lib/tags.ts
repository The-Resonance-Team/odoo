import { OM_TAXES, type OmTaxBundleRow } from './bundle';

/**
 * Unique tax tag names produced by the OM repartition lines, sorted.
 *
 * A tax tag is an account.account.tag whose applicability is 'taxes'. The
 * chart loader maps each CSV tag name to a tag of the template's country
 * (_deref_account_tags, addons/account/models/chart_template.py:1337-1344),
 * and the VAT Return's tax_tags expressions read them back by name
 * (account_report.py:1004).
 */
export function omTaxTagNames(taxes: readonly OmTaxBundleRow[] = OM_TAXES): readonly string[] {
  const names = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) names.add(tag);
    }
  }
  return [...names].sort();
}

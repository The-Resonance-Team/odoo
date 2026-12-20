import {
  BO_TAX_GROUPS,
  type BoRepartitionBundleRow,
  type BoTaxBundleRow,
  type BoTaxGroupBundleRow,
} from './bundle';
import { BoTemplateError } from './errors';

/**
 * account.account_type -> internal_group: Odoo keeps the segment before the
 * first underscore (account_account.py:716-722), so asset_receivable is asset,
 * liability_payable is liability and off_balance is off.
 */
export function internalGroupOf(accountType: string): string {
  return accountType.split('_', 1)[0] ?? '';
}

/**
 * _compute_use_in_tax_closing (account_tax.py:5255-5262): a tax repartition
 * line whose account's internal group is not income/expense is used in the tax
 * closing entry. The field is store=True, readonly=False, so an explicit CSV
 * value wins over the compute. A missing account makes the line unusable
 * (Odoo tests the truthiness of account_id).
 */
export function boUseInTaxClosing(
  line: BoRepartitionBundleRow,
  accountType: string | null,
): boolean {
  if (line.useInTaxClosing !== null) return line.useInTaxClosing;
  if (line.repartitionType !== 'tax' || accountType === null) return false;
  const group = internalGroupOf(accountType);
  return group !== 'income' && group !== 'expense';
}

/** The company-level default price mode (company.py:294-300, default excluded). */
export type BoCompanyPriceInclude = 'tax_included' | 'tax_excluded';

/**
 * _compute_price_include (account_tax.py:313-320) and _is_price_included
 * (:905-925): a price_include_override wins over the company default
 * account_price_include. The negative-factor and special document modes of
 * _is_price_included are document-time inputs, not chart-template data, and
 * are not modelled.
 */
export function boTaxPriceInclude(
  tax: BoTaxBundleRow,
  companyPriceInclude: BoCompanyPriceInclude = 'tax_excluded',
): boolean {
  if (tax.priceIncludeOverride) return tax.priceIncludeOverride === 'tax_included';
  return companyPriceInclude === 'tax_included';
}

/**
 * _compute_tax_group_id (account_tax.py:289-304): a tax keeps its CSV group;
 * otherwise it takes the first group of its country and company, then the
 * first group without a country. The company filter is not modelled: the
 * caller's groups are already the company's.
 */
export function boExpectedTaxGroupXmlid(
  tax: BoTaxBundleRow,
  groups: readonly BoTaxGroupBundleRow[] = BO_TAX_GROUPS,
  countryCode = 'BO',
): string | null {
  if (tax.taxGroupXmlid) return tax.taxGroupXmlid;
  const group =
    groups.find((row) => row.countryCode === countryCode) ??
    groups.find((row) => row.countryCode === '') ??
    groups[0];
  return group?.xmlid ?? null;
}

/**
 * The default-tax constraint at company.py:455-460: the default sale tax must
 * have type_tax_use sale and the default purchase tax purchase. A null tax is
 * not checked (the many2one is simply unset).
 */
export function assertBoDefaultTaxTypes(
  sale: { readonly typeTaxUse: string } | null,
  purchase: { readonly typeTaxUse: string } | null,
): void {
  if (sale !== null && sale.typeTaxUse !== 'sale') {
    throw new BoTemplateError(
      'default_tax_type_mismatch',
      "default sale tax must have type_tax_use 'sale'",
    );
  }
  if (purchase !== null && purchase.typeTaxUse !== 'purchase') {
    throw new BoTemplateError(
      'default_tax_type_mismatch',
      "default purchase tax must have type_tax_use 'purchase'",
    );
  }
}

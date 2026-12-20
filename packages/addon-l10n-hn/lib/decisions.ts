import {
  HN_TAX_GROUPS,
  type HnRepartitionBundleRow,
  type HnTaxBundleRow,
  type HnTaxGroupBundleRow,
} from './bundle';
import { HnTemplateError } from './errors';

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
export function hnUseInTaxClosing(
  line: HnRepartitionBundleRow,
  accountType: string | null,
): boolean {
  if (line.useInTaxClosing !== null) return line.useInTaxClosing;
  if (line.repartitionType !== 'tax' || accountType === null) return false;
  const group = internalGroupOf(accountType);
  return group !== 'income' && group !== 'expense';
}

/** The company-level default price mode (company.py:294-300, default excluded). */
export type HnCompanyPriceInclude = 'tax_included' | 'tax_excluded';

/**
 * _compute_price_include (account_tax.py:313-320) and _is_price_included
 * (:905-925): a price_include_override wins over the company default
 * account_price_include. The negative-factor and special document modes of
 * _is_price_included are document-time inputs, not chart-template data, and
 * are not modelled.
 */
export function hnTaxPriceInclude(
  tax: HnTaxBundleRow,
  companyPriceInclude: HnCompanyPriceInclude = 'tax_excluded',
): boolean {
  if (tax.priceIncludeOverride) return tax.priceIncludeOverride === 'tax_included';
  return companyPriceInclude === 'tax_included';
}

/**
 * _compute_tax_group_id (account_tax.py:289-304): a tax keeps its CSV group;
 * otherwise it takes the first group of its country and company, then the
 * first group without a country. The HN bundle has one HN group, so the
 * fallback is that group.
 */
export function hnExpectedTaxGroupXmlid(
  tax: HnTaxBundleRow,
  groups: readonly HnTaxGroupBundleRow[] = HN_TAX_GROUPS,
): string | null {
  if (tax.taxGroupXmlid) return tax.taxGroupXmlid;
  return groups[0]?.xmlid ?? null;
}

/**
 * The default-tax constraint at company.py:455-460: the default sale tax must
 * have type_tax_use sale and the default purchase tax purchase. A null tax is
 * not checked (the many2one is simply unset).
 */
export function assertHnDefaultTaxTypes(
  sale: { readonly typeTaxUse: string } | null,
  purchase: { readonly typeTaxUse: string } | null,
): void {
  if (sale !== null && sale.typeTaxUse !== 'sale') {
    throw new HnTemplateError(
      'default_tax_type_mismatch',
      "default sale tax must have type_tax_use 'sale'",
    );
  }
  if (purchase !== null && purchase.typeTaxUse !== 'purchase') {
    throw new HnTemplateError(
      'default_tax_type_mismatch',
      "default purchase tax must have type_tax_use 'purchase'",
    );
  }
}

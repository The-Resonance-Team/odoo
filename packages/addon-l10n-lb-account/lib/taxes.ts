import { LB_TAX_GROUPS, LB_TAXES, type LbTaxBundleRow, type LbTaxGroupBundleRow } from './bundle';

const taxByXmlid = new Map(LB_TAXES.map((row) => [row.xmlid, row]));
const taxGroupByXmlid = new Map(LB_TAX_GROUPS.map((row) => [row.xmlid, row]));

/**
 * A tax of account.tax-lb.csv by its Odoo xmlid, or null.
 * Source: l10n_lb_account/data/template/account.tax-lb.csv lines 2-33.
 */
export function lbTaxByXmlid(xmlid: string): LbTaxBundleRow | null {
  return taxByXmlid.get(xmlid) ?? null;
}

/**
 * A tax group of account.tax.group-lb.csv by its Odoo xmlid, or null.
 * Source: l10n_lb_account/data/template/account.tax.group-lb.csv lines 2-4.
 */
export function lbTaxGroupByXmlid(xmlid: string): LbTaxGroupBundleRow | null {
  return taxGroupByXmlid.get(xmlid) ?? null;
}

/**
 * The taxes of one type_tax_use ('sale' or 'purchase'), in template file order.
 * Source: l10n_lb_account/data/template/account.tax-lb.csv lines 2-33.
 */
export function lbTaxesByTypeUse(typeTaxUse: string): readonly LbTaxBundleRow[] {
  return LB_TAXES.filter((row) => row.typeTaxUse === typeTaxUse);
}

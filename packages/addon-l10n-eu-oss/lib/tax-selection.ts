/**
 * Tax selection decisions of Odoo 20 `l10n_eu_oss`'s `_map_eu_taxes`.
 */

/** The `account.tax` fields the OSS selection reads. */
export interface DomesticTaxFlags {
  readonly typeTaxUse: string;
  readonly amountType: string;
  readonly taxGroupId: number | null | undefined;
}

/**
 * Whether one tax is a domestic tax the OSS mapping copies: sale,
 * percent amount type, and not in an OSS tax group. The company domain
 * (`_check_company_domain`) is a caller filter.
 * Source: `odoo-old/addons/l10n_eu_oss/models/res_company.py:36-41`.
 */
export function isOssDomesticTax(tax: DomesticTaxFlags, ossTaxGroupIds: Iterable<number>): boolean {
  return (
    tax.typeTaxUse === 'sale' &&
    tax.amountType === 'percent' &&
    (tax.taxGroupId == null || !new Set(ossTaxGroupIds).has(tax.taxGroupId))
  );
}

/**
 * Whether an `ir.model.data` row identifies an OSS tax group: module
 * `account`, model `account.tax.group`, name containing `oss_tax_group`
 * (Odoo searches it with `ilike`).
 * Source: `res_company.py:28-31`.
 */
export function isOssTaxGroupXmlId(module: string, model: string, name: string): boolean {
  return (
    module === 'account' &&
    model === 'account.tax.group' &&
    name.toLowerCase().includes('oss_tax_group')
  );
}

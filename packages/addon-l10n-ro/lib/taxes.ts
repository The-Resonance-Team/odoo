import { RO_TAXES, RO_TAX_GROUPS, type RoTaxBundleRow, type RoTaxGroupBundleRow } from './bundle';

/**
 * Pure queries over the Romania tax bundle. The fields read are the Odoo
 * account.tax columns carried by the template CSV; nothing here touches the
 * ORM or a database.
 */

/** The tax with this xmlid, or undefined. */
export function roTax(
  xmlid: string,
  taxes: readonly RoTaxBundleRow[] = RO_TAXES,
): RoTaxBundleRow | undefined {
  return taxes.find((tax) => tax.xmlid === xmlid);
}

/** The tax group with this xmlid, or undefined. */
export function roTaxGroup(
  xmlid: string,
  groups: readonly RoTaxGroupBundleRow[] = RO_TAX_GROUPS,
): RoTaxGroupBundleRow | undefined {
  return groups.find((group) => group.xmlid === xmlid);
}

/**
 * The tax amount as Odoo stores it (`amount`, a float; an absent CSV value is
 * the Odoo default 0.0). The bundle keeps the exact CSV text, so the caller
 * decides how to round; this returns the JavaScript number.
 */
export function roTaxRate(tax: RoTaxBundleRow): number {
  return tax.amount === null ? 0 : Number(tax.amount);
}

/** Distinct repartition tag names of a tax, in repartition-line order. */
export function roTaxTagNames(tax: RoTaxBundleRow): readonly string[] {
  const seen = new Set<string>();
  for (const line of tax.repartitionLines) {
    for (const tag of line.tagNames) seen.add(tag);
  }
  return [...seen];
}

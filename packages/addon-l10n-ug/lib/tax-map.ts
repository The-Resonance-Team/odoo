import { UG_TAXES, type UgTaxBundleRow } from './bundle';

/**
 * The fiscal-position tax map the UG tax data implies, keyed by fiscal
 * position xmlid then by source (original) tax xmlid.
 *
 * Mirrors _compute_tax_map (account/models/partner.py:161-178): for every
 * destination tax of a position, each of its original_tax_ids gets the
 * destination appended, in tax read order. In the UG CSV a tax row is a
 * destination of every position in its fiscal_position_ids column, and its
 * originals are the original_tax_ids column. A source mapped by several
 * positions keeps one destination list per position.
 */
export function ugFiscalPositionTaxMap(
  taxes: readonly UgTaxBundleRow[] = UG_TAXES,
): ReadonlyMap<string, ReadonlyMap<string, readonly string[]>> {
  const byPosition = new Map<string, Map<string, string[]>>();
  for (const tax of taxes) {
    if (tax.originalTaxXmlids.length === 0) continue;
    for (const position of tax.fiscalPositionXmlids) {
      let taxMap = byPosition.get(position);
      if (!taxMap) {
        taxMap = new Map();
        byPosition.set(position, taxMap);
      }
      for (const source of tax.originalTaxXmlids) {
        const destinations = taxMap.get(source);
        if (destinations) destinations.push(tax.xmlid);
        else taxMap.set(source, [tax.xmlid]);
      }
    }
  }
  return byPosition;
}

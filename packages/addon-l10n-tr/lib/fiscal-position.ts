import {
  TR_FISCAL_POSITIONS,
  TR_TAXES,
  type TrFiscalPositionBundleRow,
  type TrTaxBundleRow,
} from './bundle';

/**
 * Account fiscal position tax map, the pure core of
 * account.fiscal.position._compute_tax_map
 * (odoo-old/addons/account/models/partner.py:106-114): for every destination
 * tax linked to a position, each tax it replaces (original_tax_ids) maps to
 * it, so tax_map[src_tax_id] is the list of destination tax ids.
 *
 * The relations come from the chart template CSV: a tax's fiscal_position_ids
 * links it as a destination, and original_tax_ids names the domestic taxes it
 * replaces. Storing them (account_fiscal_position_account_tax_rel,
 * account_tax_alternatives) is a loader concern, not ported here.
 *
 * Returns one map per fiscal position xmlid, in bundle order; inside it the
 * source taxes keep first-seen order and destinations keep tax bundle order.
 */
export function trFiscalPositionTaxMap(
  taxes: readonly TrTaxBundleRow[] = TR_TAXES,
  positions: readonly TrFiscalPositionBundleRow[] = TR_FISCAL_POSITIONS,
): ReadonlyMap<string, ReadonlyMap<string, readonly string[]>> {
  const byPosition = new Map<string, Map<string, string[]>>();
  for (const position of positions) byPosition.set(position.xmlid, new Map());
  for (const tax of taxes) {
    for (const positionXmlid of tax.fiscalPositionXmlids) {
      const taxMap = byPosition.get(positionXmlid);
      if (!taxMap) continue;
      for (const sourceXmlid of tax.originalTaxXmlids) {
        const destinations = taxMap.get(sourceXmlid) ?? [];
        destinations.push(tax.xmlid);
        taxMap.set(sourceXmlid, destinations);
      }
    }
  }
  return byPosition;
}

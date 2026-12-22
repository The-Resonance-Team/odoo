import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';

import { SN_TAXES } from './taxes-sn';
import type { SnTaxBundleRow } from './tax-types';

/**
 * The tax map of one SN fiscal position, mirroring
 * `account.fiscal.position._compute_tax_map` (partner.py:106-114) over this
 * addon's tax rows.
 *
 * Odoo builds the map from `position.tax_ids` (destination taxes) and each
 * destination's `original_tax_ids`: the taxes whose `fiscal_position_ids`
 * list the position. Tax xmlids stand in for record ids, so the result is
 * keyed by xmlid. The returned map has one entry per original tax.
 */
export function snTaxMap(
  positionXmlid: string,
  taxes: readonly SnTaxBundleRow[] = SN_TAXES,
): ReadonlyMap<string, readonly string[]> {
  const members = taxes.filter((tax) => tax.fiscalPositionXmlids.includes(positionXmlid));
  const taxMap = computeTaxMap(
    members.map((tax) => ({ id: tax.xmlid, originalTaxIds: tax.originalTaxXmlids })),
  );
  // OpaqueId is string | number; every id passed above is a string xmlid.
  return new Map(
    [...taxMap].map(([source, destinations]) => [String(source), destinations.map(String)]),
  );
}

/**
 * `account.fiscal.position.map_tax` (partner.py:161-178) over this addon's
 * rows: apply the position's map, keeping a tax that is unmapped when it has
 * no fiscal position or lists this one, and dropping it otherwise. First
 * occurrence wins; an unknown tax xmlid has no fiscal position, like a tax the
 * caller failed to read.
 */
export function snMapTax(
  positionXmlid: string,
  taxXmlids: readonly string[],
  taxes: readonly SnTaxBundleRow[] = SN_TAXES,
): readonly string[] {
  const fiscalPositionIds = new Map(taxes.map((tax) => [tax.xmlid, tax.fiscalPositionXmlids]));
  const mapped = mapTax(
    { id: positionXmlid, taxMap: snTaxMap(positionXmlid, taxes) },
    taxXmlids.map((xmlid) => ({
      id: xmlid,
      fiscalPositionIds: fiscalPositionIds.get(xmlid) ?? [],
    })),
  );
  // OpaqueId is string | number; every id passed above is a string xmlid.
  return mapped.map(String);
}

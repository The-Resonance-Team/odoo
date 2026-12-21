import { mapTax } from '@odoo/pkg-tax/fiscal-position';

import {
  RO_FISCAL_POSITIONS,
  RO_TAXES,
  type RoFiscalPositionBundleRow,
  type RoTaxBundleRow,
} from './bundle';

/**
 * Fiscal-position tax mapping over the RO template data, with the semantics of
 * account's `map_tax` (addons/account/models/partner.py:161-178) as ported by
 * `@odoo/pkg-tax/fiscal-position`.
 *
 * The RO template declares no account.fiscal.position.tax lines (the fiscal
 * position CSV has no tax_ids column), so the position's tax map is empty and
 * only the fallback branch decides: a tax is kept when it has no fiscal
 * position or lists this one, and dropped otherwise. Distinct ids keep their
 * first occurrence (`unique`).
 */

/** The fiscal position with this xmlid, or undefined. */
export function roFiscalPosition(
  xmlid: string,
  positions: readonly RoFiscalPositionBundleRow[] = RO_FISCAL_POSITIONS,
): RoFiscalPositionBundleRow | undefined {
  return positions.find((position) => position.xmlid === xmlid);
}

/**
 * `map_tax` for one RO fiscal position (null = no position, taxes unchanged in
 * order with duplicates kept). Returns the mapped tax xmlids.
 */
export function roMapTaxes(
  fiscalPositionXmlid: string | null,
  taxes: readonly RoTaxBundleRow[] = RO_TAXES,
  positions: readonly RoFiscalPositionBundleRow[] = RO_FISCAL_POSITIONS,
): readonly string[] {
  let position: { id: string; taxMap: ReadonlyMap<string, readonly string[]> } | null = null;
  if (fiscalPositionXmlid !== null) {
    if (!roFiscalPosition(fiscalPositionXmlid, positions)) {
      throw new Error(`unknown fiscal position: ${fiscalPositionXmlid}`);
    }
    position = { id: fiscalPositionXmlid, taxMap: new Map() };
  }
  return mapTax(
    position,
    taxes.map((tax) => ({ id: tax.xmlid, fiscalPositionIds: tax.fiscalPositionXmlids })),
  ).map(String);
}

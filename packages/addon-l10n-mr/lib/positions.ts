import {
  MR_FISCAL_POSITIONS,
  MR_TAXES,
  type MrFiscalPositionBundleRow,
  type MrTaxBundleRow,
} from './bundle';

/**
 * Tax alternatives attached to a fiscal position.
 *
 * account.fiscal.position._compute_tax_map
 * (account/models/partner.py:105-110) groups each destination tax of the
 * position by the taxes it replaces:
 *
 *     tax_map = defaultdict(list)
 *     for dest_tax in position.tax_ids:
 *         for src_tax in dest_tax.original_tax_ids:
 *             tax_map[src_tax.id].append(dest_tax.id)
 *
 * The l10n_mr data feeds it through the chart template loader: a tax CSV row's
 * `fiscal_position_ids` links the tax to the position and `original_tax_ids`
 * lists the taxes it replaces (account/models/chart_template.py:427-448).
 * In l10n_mr only the Export position has such a mapping: VAT 0% export
 * (vat_out_50_0) replaces the seven domestic taxes listed in its CSV row, so
 * applying the Export position maps each of them to the export tax. The
 * Domestic position links 13 destination taxes with no originals, so its map
 * is empty.
 */
export interface MrFiscalPositionTaxMap {
  readonly fiscalPositionXmlid: string;
  /** Source tax xmlid to the destination tax xmlids, in bundle order. */
  readonly taxMap: Readonly<Record<string, readonly string[]>>;
}

export function mrFiscalPositionTaxMap(
  positions: readonly MrFiscalPositionBundleRow[] = MR_FISCAL_POSITIONS,
  taxes: readonly MrTaxBundleRow[] = MR_TAXES,
): readonly MrFiscalPositionTaxMap[] {
  const maps = new Map<string, Map<string, string[]>>(
    positions.map((position) => [position.xmlid, new Map<string, string[]>()]),
  );
  for (const destination of taxes) {
    for (const positionXmlid of destination.fiscalPositionXmlids) {
      const taxMap = maps.get(positionXmlid);
      if (!taxMap) continue;
      for (const sourceXmlid of destination.originalTaxXmlids) {
        const destinations = taxMap.get(sourceXmlid) ?? [];
        if (!destinations.includes(destination.xmlid)) destinations.push(destination.xmlid);
        taxMap.set(sourceXmlid, destinations);
      }
    }
  }
  return positions.map((position) => ({
    fiscalPositionXmlid: position.xmlid,
    taxMap: Object.fromEntries(maps.get(position.xmlid) ?? new Map<string, string[]>()),
  }));
}

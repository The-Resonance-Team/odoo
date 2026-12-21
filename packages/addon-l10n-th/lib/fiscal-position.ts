// Pure Thailand fiscal position tax mappings.
//
// Source: odoo-old/addons/l10n_th/data/template/account.tax-th.csv and
// account.fiscal.position-th.csv (Odoo 20 @ 67611077d3ee), read by
// account/models/chart_template.py:428-450: a tax with
// `fiscal_position_ids` is linked to each position, and its
// `original_tax_ids` become the tax mappings (only for taxes created in
// this chart). The ORM links and `map_tax` stay in the caller.
import { TH_FISCAL_POSITIONS, TH_TAXES } from './bundle';

export interface ThFiscalPositionTaxLink {
  readonly fiscalPositionXmlid: string;
  /** The tax the position maps from (`original_tax_ids`). */
  readonly originalTaxXmlid: string;
  /** The tax the position maps to (the row carrying the original). */
  readonly taxXmlid: string;
}

/**
 * Every (position, original tax, tax) link of the TH chart, in CSV tax order
 * then `fiscal_position_ids` order then `original_tax_ids` order. Odoo's
 * `Command.link` de-duplicates by target, so repeated pairs are collapsed
 * while keeping the first occurrence.
 */
export function thFiscalPositionTaxLinks(): readonly ThFiscalPositionTaxLink[] {
  const seen = new Set<string>();
  const links: ThFiscalPositionTaxLink[] = [];
  for (const tax of TH_TAXES) {
    for (const fiscalPositionXmlid of tax.fiscalPositionXmlids) {
      for (const originalTaxXmlid of tax.originalTaxXmlids) {
        const key = `${fiscalPositionXmlid}|${originalTaxXmlid}|${tax.xmlid}`;
        if (seen.has(key)) continue;
        seen.add(key);
        links.push({ fiscalPositionXmlid, originalTaxXmlid, taxXmlid: tax.xmlid });
      }
    }
  }
  return links;
}

/**
 * `map_tax` for one position: original tax xmlid -> destination tax xmlids,
 * in link order. A position without links returns an empty map.
 */
export function thTaxMapForFiscalPosition(
  fiscalPositionXmlid: string,
): ReadonlyMap<string, readonly string[]> {
  const map = new Map<string, string[]>();
  for (const link of thFiscalPositionTaxLinks()) {
    if (link.fiscalPositionXmlid !== fiscalPositionXmlid) continue;
    const destinations = map.get(link.originalTaxXmlid) ?? [];
    destinations.push(link.taxXmlid);
    map.set(link.originalTaxXmlid, destinations);
  }
  return map;
}

/** The TH positions that apply automatically, in sequence order (the CSV order). */
export function thAutoApplyFiscalPositions(): readonly string[] {
  return TH_FISCAL_POSITIONS.filter((position) => position.autoApply).map(
    (position) => position.xmlid,
  );
}

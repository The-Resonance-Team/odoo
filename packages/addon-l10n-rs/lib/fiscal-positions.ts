import {
  RS_FISCAL_POSITIONS,
  RS_TAXES,
  type RsFiscalPositionBundleRow,
  type RsTaxBundleRow,
} from './bundle';

/**
 * Fiscal position data of l10n_rs
 * data/template/account.fiscal.position-rs.csv:1-4.
 *
 * The CSV row without an id continues the previous record
 * (chart_template.py:1369-1396), so the single account mapping
 * rs_604 -> rs_605 belongs to the foreign-customer position, not the
 * domestic one. Taxes link to positions through their fiscal_position_ids
 * many2many column; l10n_rs defines no tax-to-tax mapping.
 */
export function rsFiscalPosition(xmlid: string): RsFiscalPositionBundleRow | null {
  return RS_FISCAL_POSITIONS.find((row) => row.xmlid === xmlid) ?? null;
}

/**
 * Destination account for a source account under a fiscal position, or null
 * when the position does not remap it. This is the data of
 * account.fiscal.position.account, applied by the account module, not here.
 */
export function rsFiscalPositionAccountMap(
  positionXmlid: string,
  sourceAccountXmlid: string,
): string | null {
  const position = rsFiscalPosition(positionXmlid);
  const mapping = position?.accountMappings.find(
    (row) => row.sourceAccountXmlid === sourceAccountXmlid,
  );
  return mapping?.destinationAccountXmlid ?? null;
}

/** Tax xmlids whose fiscal_position_ids include the given position. */
export function rsTaxXmlidsForFiscalPosition(
  positionXmlid: string,
  taxes: readonly RsTaxBundleRow[] = RS_TAXES,
): readonly string[] {
  return taxes
    .filter((tax) => tax.fiscalPositionXmlids.includes(positionXmlid))
    .map((tax) => tax.xmlid);
}

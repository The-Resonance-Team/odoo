import {
  KZ_FISCAL_POSITIONS,
  KZ_TAXES,
  type KzFiscalPositionBundleRow,
  type KzTaxBundleRow,
} from './bundle';

/**
 * Taxes mapped to a fiscal position. The tax CSV fiscal_position_ids column
 * fills the account.fiscal.position tax_ids many2many
 * (addons/account/models/chart_template.py:1340-1346), so membership is the
 * inverse of that column. An unknown xmlid matches nothing.
 */
export function kzTaxesForFiscalPosition(
  xmlid: string,
  taxes: readonly KzTaxBundleRow[] = KZ_TAXES,
): readonly KzTaxBundleRow[] {
  return taxes.filter((tax) => tax.fiscalPositionXmlids.includes(xmlid));
}

/**
 * The fiscal-position to tax-xmlid decision table, in bundle order: which
 * taxes apply for National, EEU and International trade. Positions without
 * taxes still appear with an empty list.
 */
export function kzFiscalPositionTaxMap(
  taxes: readonly KzTaxBundleRow[] = KZ_TAXES,
  fiscalPositions: readonly KzFiscalPositionBundleRow[] = KZ_FISCAL_POSITIONS,
): Readonly<Record<string, readonly string[]>> {
  return Object.fromEntries(
    fiscalPositions.map((position) => [
      position.xmlid,
      kzTaxesForFiscalPosition(position.xmlid, taxes).map((tax) => tax.xmlid),
    ]),
  );
}

/**
 * Distinct account xmlids referenced by tax repartition lines, in first-seen
 * order. These are the accounts a chart load must have before the taxes
 * (kz3130 VAT output, kz1420 VAT input for the KZ data).
 */
export function kzTaxAccountXmlids(taxes: readonly KzTaxBundleRow[] = KZ_TAXES): readonly string[] {
  const seen = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) seen.add(line.accountXmlid);
    }
  }
  return [...seen];
}

/** Taxes carrying a tag name on any repartition line. */
export function kzTaxesByTagName(
  tagName: string,
  taxes: readonly KzTaxBundleRow[] = KZ_TAXES,
): readonly KzTaxBundleRow[] {
  return taxes.filter((tax) =>
    tax.repartitionLines.some((line) => line.tagNames.includes(tagName)),
  );
}

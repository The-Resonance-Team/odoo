import {
  EE_FISCAL_POSITIONS,
  EE_TAXES,
  type EeFiscalPositionBundleRow,
  type EeTaxBundleRow,
} from './bundle';

/** One tax substitution of a fiscal position: the mapped tax replaces the original. */
export interface EeTaxMapEntry {
  readonly fromTaxXmlid: string;
  readonly toTaxXmlid: string;
}

export function eeFiscalPosition(xmlid: string): EeFiscalPositionBundleRow | undefined {
  return EE_FISCAL_POSITIONS.find((position) => position.xmlid === xmlid);
}

/**
 * The taxes a fiscal position restricts or maps to: every tax whose
 * fiscal_position_ids contains it (account.tax-ee.csv).
 */
export function eeTaxesForFiscalPosition(positionXmlid: string): readonly EeTaxBundleRow[] {
  return EE_TAXES.filter((tax) => tax.fiscalPositionXmlids.includes(positionXmlid));
}

/**
 * The tax map of a fiscal position, derived the way Odoo builds it from the
 * taxes: each tax in the position replaces each of its original_tax_ids
 * (dest = the tax, src = the listed tax). Tax order and original order follow
 * the bundle (CSV order).
 */
export function eeFiscalPositionTaxMap(positionXmlid: string): readonly EeTaxMapEntry[] {
  const entries: EeTaxMapEntry[] = [];
  for (const tax of eeTaxesForFiscalPosition(positionXmlid)) {
    for (const original of tax.originalTaxXmlids) {
      entries.push({ fromTaxXmlid: original, toTaxXmlid: tax.xmlid });
    }
  }
  return entries;
}

/** The account substitutions of a fiscal position (account_ids/src -> dest). */
export function eeFiscalPositionAccountMap(
  positionXmlid: string,
): EeFiscalPositionBundleRow['accountMappings'] {
  return eeFiscalPosition(positionXmlid)?.accountMappings ?? [];
}

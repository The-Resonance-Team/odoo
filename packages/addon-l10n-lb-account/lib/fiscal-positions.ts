import {
  LB_FISCAL_POSITIONS,
  LB_TAXES,
  type LbFiscalPositionBundleRow,
  type LbTaxBundleRow,
} from './bundle';
import { LbLocalizationError } from './errors';

const positionByXmlid = new Map(LB_FISCAL_POSITIONS.map((row) => [row.xmlid, row]));

function requirePosition(xmlid: string): LbFiscalPositionBundleRow {
  const position = positionByXmlid.get(xmlid);
  if (!position) {
    throw new LbLocalizationError(
      'unknown_fiscal_position_xmlid',
      `unknown fiscal position ${xmlid}`,
    );
  }
  return position;
}

/**
 * A fiscal position of account.fiscal.position-lb.csv by its Odoo xmlid, or
 * null. Source: l10n_lb_account/data/template/account.fiscal.position-lb.csv
 * lines 2-3.
 */
export function lbFiscalPositionByXmlid(xmlid: string): LbFiscalPositionBundleRow | null {
  return positionByXmlid.get(xmlid) ?? null;
}

/**
 * The taxes whose fiscal_position_ids contain the position, in template file
 * order. This is the account.fiscal.position tax_ids many2many read from the
 * tax side (account/models/partner.py:47-56).
 * Source: l10n_lb_account/data/template/account.tax-lb.csv lines 2-33.
 */
export function lbTaxesForFiscalPosition(xmlid: string): readonly LbTaxBundleRow[] {
  requirePosition(xmlid);
  return LB_TAXES.filter((tax) => tax.fiscalPositionXmlids.includes(xmlid));
}

/**
 * The tax mapping of a fiscal position, as account.fiscal.position's
 * _compute_tax_map builds it (account/models/partner.py:106-112): for every
 * destination tax of the position, each of its original_tax_ids maps to that
 * destination. Keys and values are tax xmlids; a source tax maps to every
 * destination that names it.
 * Source: l10n_lb_account/data/template/account.tax-lb.csv lines 2-33.
 */
export function lbTaxMapForFiscalPosition(xmlid: string): ReadonlyMap<string, readonly string[]> {
  requirePosition(xmlid);
  const mapped = new Map<string, string[]>();
  for (const tax of LB_TAXES) {
    if (!tax.fiscalPositionXmlids.includes(xmlid)) continue;
    for (const original of tax.originalTaxXmlids) {
      const destinations = mapped.get(original) ?? [];
      destinations.push(tax.xmlid);
      mapped.set(original, destinations);
    }
  }
  return mapped;
}

/**
 * The first auto-applying fiscal position for a partner country code, or null.
 * Ports _get_fiscal_position and _get_first_matching_fpos for the LB data
 * (account/models/partner.py:220-291): no partner country returns no position
 * (:286-287); otherwise positions are tried by sequence and a position matches
 * when it has no country or the partner country equals it (:246-249). No LB
 * position declares a country group, state, zip range or required tax id, so
 * those validations never filter here; the company-depth sort of :221 has no
 * pure counterpart and sequence alone orders the two positions.
 * Source: l10n_lb_account/data/template/account.fiscal.position-lb.csv lines 2-3.
 */
export function lbAutoApplyFiscalPosition(
  countryCode: string | null,
): LbFiscalPositionBundleRow | null {
  if (countryCode === null || countryCode === '') return null;
  const code = countryCode.toUpperCase();
  const candidates = LB_FISCAL_POSITIONS.filter((position) => position.autoApply).sort(
    (left, right) => left.sequence - right.sequence,
  );
  return (
    candidates.find((position) => position.countryCode === null || position.countryCode === code) ??
    null
  );
}

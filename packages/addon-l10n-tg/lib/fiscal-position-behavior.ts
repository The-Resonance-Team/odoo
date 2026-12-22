import type { TgChart } from './chart';
import { TgChartError } from './errors';
import type { TgFiscalPositionRow } from './types';

/**
 * Fiscal position behavior derived from the TG chart data.
 *
 * These mirror the account-side methods that consume a localization's
 * fiscal positions; the l10n_tg addon itself only declares the data.
 */

/**
 * The tax mapping of one fiscal position, mirroring
 * account.fiscal.position._compute_tax_map
 * (odoo-old/addons/account/models/partner.py:106-112): for every destination
 * tax linked to the position, each tax it replaces maps to it
 * (`original_tax_ids` is the "Replaces" many2many,
 * account/models/account_tax.py:85-98). The TG CSVs declare the links with
 * `fiscal_position_ids` and the replacements with `original_tax_ids`.
 *
 * The returned record keeps Odoo's list order: destination taxes in tax order
 * (the CSV order here, every tax having sequence 0), source taxes in the order
 * declared on the destination.
 */
export function tgFiscalPositionTaxMap(
  chart: TgChart,
  fiscalPositionXmlid: string,
): Readonly<Record<string, readonly string[]>> {
  if (!chart.fiscalPositions.some((position) => position.xmlid === fiscalPositionXmlid)) {
    throw new TgChartError(
      'unknown_fiscal_position_reference',
      `unknown_fiscal_position_reference: ${fiscalPositionXmlid}`,
    );
  }
  const map: Record<string, string[]> = {};
  for (const tax of chart.taxes) {
    if (!tax.fiscalPositionXmlids.includes(fiscalPositionXmlid)) continue;
    for (const original of tax.originalTaxXmlids) {
      (map[original] ??= []).push(tax.xmlid);
    }
  }
  return map;
}

/**
 * The auto-apply fiscal position for a partner country, mirroring the
 * country/country-group branch of account.fiscal.position matching:
 * _get_fiscal_position returns nothing without a partner country
 * (partner.py:286-287), then _get_first_matching_fpos sorts auto-apply
 * positions by sequence and returns the first whose validators pass
 * (partner.py:220-256).
 *
 * Only the validators this data exercises are modelled: `country_id` and
 * `vat_required` (both TG positions set it False). A position declaring a
 * country group or requiring a VAT number cannot be decided from a country
 * code alone and never matches, instead of guessing. The manual fiscal
 * position on the partner, the EU VAT prefix rules and the delivery address
 * are out of scope.
 */
export function tgAutoFiscalPosition(
  chart: TgChart,
  countryCode: string | null,
): TgFiscalPositionRow | null {
  if (!countryCode) return null;
  const autoApply = chart.fiscalPositions
    .filter((position) => position.autoApply)
    .sort((left, right) => left.sequence - right.sequence);
  for (const position of autoApply) {
    if (position.vatRequired || position.countryGroupXmlid !== null) continue;
    if (position.countryXmlid !== null && countryCodeOf(position.countryXmlid) !== countryCode) {
      continue;
    }
    return position;
  }
  return null;
}

/** res.country code of a base.* xmlid, e.g. base.tg -> TG. */
function countryCodeOf(xmlid: string): string | null {
  const [module, code] = xmlid.split('.');
  return module === 'base' && code ? code.toUpperCase() : null;
}

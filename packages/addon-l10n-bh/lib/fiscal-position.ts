import { BH_FISCAL_POSITIONS } from './bundle';

/**
 * Automatic fiscal-position matching for the Bahrain chart.
 *
 * The three positions come from
 * l10n_bh/data/template/account.fiscal.position-bh.csv: Bahrain (sequence 1,
 * country base.bh), Non-Bahrain (GCC) (sequence 2, country group
 * base.gulf_cooperation_council) and Non-Bahrain (sequence 3, no country).
 *
 * The matching is the country part of account's `_get_fiscal_position`
 * (account/models/partner.py:259-291) and its per-position validators
 * (`_get_fpos_validation_functions`, partner.py:227-256):
 * - a partner without a country gets no position (partner.py:286-287), even
 *   though the last position declares no country of its own;
 * - only auto_apply positions are considered (partner.py:289);
 * - positions are tried in sequence order (partner.py:221);
 * - a position with a country matches only that country, one with a country
 *   group matches only members of the group, and one with neither matches any
 *   partner that has a country.
 * The BH data sets no vat_required, zip range or state, so those validators
 * always pass here and are not modelled; the manual position, delivery address
 * and EU-VAT handling (partner.py:267-284) are outside this helper.
 */

/**
 * Countries of base.gulf_cooperation_council, from Odoo's
 * base/data/res_country_data.xml:1763-1767 (Saudi Arabia, UAE, Bahrain, Oman,
 * Qatar, Kuwait), in the source order.
 */
export const GCC_COUNTRY_CODES = ['SA', 'AE', 'BH', 'OM', 'QA', 'KW'] as const;

/** One GCC country code. */
export type GccCountryCode = (typeof GCC_COUNTRY_CODES)[number];

/** Whether a stored country code belongs to the GCC group. */
export function isGccCountry(countryCode: string | null | undefined): boolean {
  return countryCode !== null && countryCode !== undefined
    ? (GCC_COUNTRY_CODES as readonly string[]).includes(countryCode)
    : false;
}

/**
 * The xmlid of the first auto-apply Bahrain fiscal position matching a partner
 * country, or null. `countryCode` is the stored res.country code (uppercase);
 * the comparison is exact like Odoo's record comparison.
 *
 * The optional `gccCountryCodes` exists for tests and for a caller with a
 * different country-group source; it defaults to the pinned GCC list.
 */
export function bhFiscalPositionForCountry(
  countryCode: string | null | undefined,
  gccCountryCodes: readonly string[] = GCC_COUNTRY_CODES,
): string | null {
  if (!countryCode) {
    return null;
  }
  const gcc = new Set(gccCountryCodes);
  const bySequence = [...BH_FISCAL_POSITIONS].sort((a, b) => a.sequence - b.sequence);
  for (const position of bySequence) {
    if (!position.autoApply) {
      continue;
    }
    if (position.countryCode !== null && position.countryCode !== countryCode) {
      continue;
    }
    if (position.countryGroupXmlid !== null && !gcc.has(countryCode)) {
      continue;
    }
    return position.xmlid;
  }
  return null;
}

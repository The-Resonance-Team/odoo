import { NE_FISCAL_POSITIONS, type NeFiscalPositionRow } from './bundle';

/**
 * Auto-applied fiscal position for a partner country, mirroring how Odoo
 * applies the NE data.
 *
 * l10n_ne/data/template/account.fiscal.position-ne.csv:1-3 defines "National"
 * (sequence 1, auto_apply, country base.ne) and "International" (sequence 3,
 * auto_apply, no country). Odoo accepts a position when its country is unset
 * or equals the partner country and vat_required passes
 * (_get_fpos_validation_functions, account/models/partner.py:234-260; both NE
 * positions require no VAT and set no zip, state or country group), then takes
 * the lowest sequence (_get_first_matching_fpos, partner.py:226-232). National
 * therefore wins for Niger and International for every other known country.
 * With no partner country Odoo returns an empty position
 * (_get_fiscal_position, partner.py:262-302).
 */
export function neFiscalPositionForCountry(countryCode: string | null): NeFiscalPositionRow | null {
  if (!countryCode) return null;
  const code = countryCode.toUpperCase();
  const national = NE_FISCAL_POSITIONS.find((position) => position.countryCode === code);
  if (national) return national;
  return NE_FISCAL_POSITIONS.find((position) => position.countryCode === null) ?? null;
}

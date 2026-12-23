/**
 * POS server-data mappings from l10n_pe_pos/models/pos_session.py:8-13,
 * models/res_partner.py:20-25, models/res_city.py:9-11 and
 * models/l10n_pe_res_city_district.py:12-14.
 */

/**
 * `_load_pos_data_models` (pos_session.py:8-13): the two city models are
 * loaded for a Peruvian company, after the base models and without dedupe,
 * exactly like Odoo's `+=`.
 */
export function posDataModels(
  models: readonly string[],
  countryCode: string | null | undefined,
): string[] {
  const result = [...models];
  if (countryCode === 'PE') {
    result.push('l10n_pe.res.city.district', 'res.city');
  }
  return result;
}

/**
 * `res.partner._load_pos_data_fields` (res_partner.py:20-25): the district and
 * its city are loaded for a Peruvian company, appended without dedupe.
 */
export function partnerPosDataFields(
  fields: readonly string[],
  countryCode: string | null | undefined,
): string[] {
  const result = [...fields];
  if (countryCode === 'PE') {
    result.push('city_id', 'l10n_pe_district');
  }
  return result;
}

/** `res.city._load_pos_data_fields` (res_city.py:9-11): the whole field list. */
export const RES_CITY_POS_DATA_FIELDS: readonly string[] = Object.freeze([
  'name',
  'country_id',
  'state_id',
]);

/** `l10n_pe.res.city.district._load_pos_data_fields` (l10n_pe_res_city_district.py:12-14). */
export const CITY_DISTRICT_POS_DATA_FIELDS: readonly string[] = Object.freeze([
  'name',
  'city_id',
  'country_id',
  'state_id',
]);

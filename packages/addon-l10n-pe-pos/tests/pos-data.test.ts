import { describe, expect, test } from 'bun:test';

import {
  CITY_DISTRICT_POS_DATA_FIELDS,
  RES_CITY_POS_DATA_FIELDS,
  partnerPosDataFields,
  posDataModels,
} from '@odoo/addon-l10n-pe-pos';

// Odoo 20 source: pos_session.py:8-13, res_partner.py:20-25, res_city.py:9-11,
// l10n_pe_res_city_district.py:12-14.
describe('POS server-data mappings', () => {
  test('_load_pos_data_models adds the city models for Peru', () => {
    expect(posDataModels(['pos.config', 'res.partner'], 'PE')).toEqual([
      'pos.config',
      'res.partner',
      'l10n_pe.res.city.district',
      'res.city',
    ]);
    expect(posDataModels(['pos.config'], 'CL')).toEqual(['pos.config']);
  });

  test('_load_pos_data_models appends without dedupe, like Odoo +=', () => {
    expect(posDataModels(['res.city'], 'PE')).toEqual([
      'res.city',
      'l10n_pe.res.city.district',
      'res.city',
    ]);
  });

  test('res.partner._load_pos_data_fields adds city_id and the district for Peru', () => {
    expect(partnerPosDataFields(['id', 'name'], 'PE')).toEqual([
      'id',
      'name',
      'city_id',
      'l10n_pe_district',
    ]);
    expect(partnerPosDataFields(['id'], 'CL')).toEqual(['id']);
  });

  test('city and district field lists are fixed', () => {
    expect(RES_CITY_POS_DATA_FIELDS).toEqual(['name', 'country_id', 'state_id']);
    expect(CITY_DISTRICT_POS_DATA_FIELDS).toEqual(['name', 'city_id', 'country_id', 'state_id']);
  });
});

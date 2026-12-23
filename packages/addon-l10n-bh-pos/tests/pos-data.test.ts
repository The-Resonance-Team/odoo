import { describe, expect, test } from 'bun:test';

import { isBhCompany, posDataFields } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_bh_pos
//   models/res_partner.py:7-12 _load_pos_data_fields
//   static/src/overrides/models/pos_order.js:4-8 isBHCompany

const BASE_FIELDS = ['id', 'name', 'vat'];

describe('isBhCompany', () => {
  test('is true only for the exact Bahrain country code', () => {
    expect(isBhCompany('BH')).toBe(true);
    for (const code of ['SA', 'AE', 'OM', 'QA', 'KW', 'VN', 'bh', ' BH', 'BH ']) {
      expect(isBhCompany(code)).toBe(false);
    }
  });

  test('a missing country is not Bahrain', () => {
    expect(isBhCompany(undefined)).toBe(false);
    expect(isBhCompany(null)).toBe(false);
  });
});

describe('posDataFields', () => {
  test('a Bahrain company also loads commercial_partner_id', () => {
    expect(posDataFields(BASE_FIELDS, 'BH')).toEqual([
      'id',
      'name',
      'vat',
      'commercial_partner_id',
    ]);
  });

  test('other companies keep the base field list unchanged', () => {
    expect(posDataFields(BASE_FIELDS, 'SA')).toEqual(BASE_FIELDS);
    expect(posDataFields(BASE_FIELDS, 'VN')).toEqual(BASE_FIELDS);
    expect(posDataFields(BASE_FIELDS, undefined)).toEqual(BASE_FIELDS);
    expect(posDataFields(BASE_FIELDS, null)).toEqual(BASE_FIELDS);
  });

  test('the append is unconditional, like Odoo fields += [...]', () => {
    expect(posDataFields(['commercial_partner_id'], 'BH')).toEqual([
      'commercial_partner_id',
      'commercial_partner_id',
    ]);
  });

  test('does not mutate the input list', () => {
    const fields = [...BASE_FIELDS];
    const result = posDataFields(fields, 'BH');
    expect(fields).toEqual(BASE_FIELDS);
    expect(result).not.toBe(fields);
  });
});

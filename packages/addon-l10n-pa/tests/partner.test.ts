import { describe, expect, test } from 'bun:test';

import {
  PA_ADDITIONAL_IDENTIFIERS_METADATA,
  type PaIdentifierMetadata,
  onchangePaCityId,
  onchangePaCorregimiento,
  paAllAdditionalIdentifiersMetadata,
  paCorregimientoDomain,
  paFormattingAddressFields,
} from '@odoo/addon-l10n-pa';

// Sources: odoo-old/addons/l10n_pa/models/res_partner.py:10-46 and
// odoo-old/addons/l10n_pa/tools/partner_identifiers.py:6-14.

describe('PA partner identifiers', () => {
  test('PA_CEDULA metadata is the Odoo identifier dict', () => {
    // partner_identifiers.py:6-14.
    expect(PA_ADDITIONAL_IDENTIFIERS_METADATA).toEqual({
      PA_CEDULA: {
        sequence: 2,
        label: 'Cédula',
        help: 'Panama national identification number for individuals.',
        category: 'CN',
        countries: ['PA'],
      },
    });
  });

  test('PA metadata overrides the base entry of the same key and keeps others', () => {
    // res_partner.py:41-46: {**super(), **PA_ADDITIONAL_IDENTIFIERS_METADATA}.
    const other: PaIdentifierMetadata = {
      sequence: 9,
      label: 'Other',
      help: 'Other identifier.',
      category: 'VAT',
      countries: ['PA'],
    };
    const base = {
      PA_CEDULA: { ...other, label: 'base cédula' },
      PA_OTHER: other,
    };
    const merged = paAllAdditionalIdentifiersMetadata(base);
    expect(merged.PA_CEDULA?.label).toBe('Cédula');
    expect(merged.PA_OTHER).toEqual(other);
    expect(base.PA_CEDULA.label).toBe('base cédula');
  });

  test('formatting address fields append the related corregimiento name', () => {
    // res_partner.py:36-39.
    const baseFields = ['street', 'street2', 'city', 'state_id'];
    expect(paFormattingAddressFields(baseFields)).toEqual([
      'street',
      'street2',
      'city',
      'state_id',
      'l10n_pa_corregimiento_name',
    ]);
    expect(baseFields).toEqual(['street', 'street2', 'city', 'state_id']);
  });
});

describe('PA corregimiento domain', () => {
  test('is the Odoo conditional leaf, verbatim', () => {
    // res_partner.py:13: [('city_id', '=?', city_id)].
    expect(paCorregimientoDomain('city_1')).toEqual([['city_id', '=?', 'city_1']]);
    expect(paCorregimientoDomain(null)).toEqual([['city_id', '=?', null]]);
  });
});

describe('PA corregimiento onchanges', () => {
  test('selecting a corregimiento copies its district to city_id', () => {
    // res_partner.py:26-29.
    expect(onchangePaCorregimiento({ cityId: null, corregimientoCityId: 'city_1' })).toEqual({
      cityId: 'city_1',
    });
    expect(onchangePaCorregimiento({ cityId: 'city_2', corregimientoCityId: 'city_1' })).toEqual({
      cityId: 'city_1',
    });
  });

  test('no corregimiento or an unchanged district writes nothing', () => {
    expect(onchangePaCorregimiento({ cityId: 'city_1', corregimientoCityId: null })).toEqual({});
    expect(onchangePaCorregimiento({ cityId: 'city_1', corregimientoCityId: 'city_1' })).toEqual(
      {},
    );
  });

  test('changing the district clears a corregimiento of another district', () => {
    // res_partner.py:31-34.
    expect(onchangePaCityId({ cityId: 'city_2', corregimientoCityId: 'city_1' })).toEqual({
      corregimientoId: null,
    });
  });

  test('a matching, missing or empty district keeps the corregimiento', () => {
    expect(onchangePaCityId({ cityId: 'city_1', corregimientoCityId: 'city_1' })).toEqual({});
    expect(onchangePaCityId({ cityId: 'city_1', corregimientoCityId: null })).toEqual({});
    expect(onchangePaCityId({ cityId: null, corregimientoCityId: 'city_1' })).toEqual({});
  });
});

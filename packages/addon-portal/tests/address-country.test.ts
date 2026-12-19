import { describe, expect, test } from 'bun:test';

import {
  enforceCityChoice,
  getAddressFields,
  getAddressFormatFieldsMapping,
  getCitiesDomain,
  getCitiesFieldsToFetch,
  getPartnerCityField,
  getVatLabel,
  isZipBeforeCity,
} from '../index';

describe('res.country portal extensions (models/res_country.py)', () => {
  test('_enforce_city_choice (:83-95) needs a listed country, the flag and a city', () => {
    expect(enforceCityChoice({ code: 'BR', enforceCities: true, cityCount: 1 })).toBe(true);
    expect(enforceCityChoice({ code: 'BR', enforceCities: true, cityCount: 0 })).toBe(false);
    expect(enforceCityChoice({ code: 'BR', enforceCities: false, cityCount: 1 })).toBe(false);
    expect(enforceCityChoice({ code: 'BE', enforceCities: true, cityCount: 1 })).toBe(false);
    expect(enforceCityChoice(null)).toBe(false);
  });

  test('_get_partner_city_field (:77-81)', () => {
    expect(getPartnerCityField({ code: 'BR', enforceCities: true, cityCount: 2 })).toBe('city_id');
    expect(getPartnerCityField({ code: 'BE' })).toBe('city');
    expect(getPartnerCityField(null)).toBe('city');
  });

  test('_get_address_format_fields_mapping (:47-59)', () => {
    expect(getAddressFormatFieldsMapping({})).toEqual({
      state_name: 'state_id',
      state_code: 'state_id',
      country_name: 'country_id',
    });
    expect(
      getAddressFormatFieldsMapping({ code: 'BR', enforceCities: true, cityCount: 1 }),
    ).toEqual({
      state_name: 'state_id',
      state_code: 'state_id',
      country_name: 'country_id',
      city: 'city_id',
    });
  });

  test('_get_address_fields (:22-45) maps the address format', () => {
    expect(
      getAddressFields({
        addressFormatFields: ['street', 'street2', 'city', 'state_code', 'zip', 'country_name'],
        hasStates: true,
      }),
    ).toEqual(['street', 'street2', 'city', 'state_id', 'zip', 'country_id']);
  });

  test('_get_address_fields adds state_id only without state name/code', () => {
    expect(getAddressFields({ addressFormatFields: ['street', 'city'], hasStates: true })).toEqual([
      'street',
      'city',
      'state_id',
    ]);
    expect(
      getAddressFields({ addressFormatFields: ['street', 'state_name'], hasStates: true }),
    ).toEqual(['street', 'state_id']);
    expect(getAddressFields({ addressFormatFields: ['street'], hasStates: false })).toEqual([
      'street',
    ]);
  });

  test('_get_address_fields falls back to street/zip/city', () => {
    expect(getAddressFields(null)).toEqual(['street', 'zip', 'city']);
    expect(getAddressFields({ addressFormatFields: [] })).toEqual(['street', 'zip', 'city']);
  });

  test('_get_address_fields removes zip when not applicable and raises if absent', () => {
    expect(
      getAddressFields({
        addressFormatFields: ['street', 'zip', 'city'],
        zipApplicability: 'not_applicable',
      }),
    ).toEqual(['street', 'city']);
    expect(() =>
      getAddressFields({
        addressFormatFields: ['street', 'city'],
        zipApplicability: 'not_applicable',
      }),
    ).toThrow("value 'zip' not in list");
  });

  test('_is_zip_before_city (:10-20)', () => {
    expect(isZipBeforeCity(null)).toBe(false);
    expect(isZipBeforeCity({ addressFormatFields: ['street', 'zip', 'city'] })).toBe(true);
    expect(isZipBeforeCity({ addressFormatFields: ['street', 'city', 'zip'] })).toBe(false);
    expect(isZipBeforeCity({ addressFormatFields: ['street', 'city'] })).toBe(false);
    expect(
      isZipBeforeCity({
        addressFormatFields: ['street', 'zip', 'city'],
        zipApplicability: 'not_applicable',
      }),
    ).toBe(false);
    expect(isZipBeforeCity({}, ['zip', 'city'])).toBe(true);
    expect(isZipBeforeCity({}, ['city', 'zip'])).toBe(false);
  });

  test('_get_cities_data domain (:61-72)', () => {
    expect(getCitiesDomain(4)).toEqual([['country_id', '=', 4]]);
    expect(getCitiesDomain(4, 7)).toEqual([
      '&',
      ['country_id', '=', 4],
      ['state_id', 'in', [7, false]],
    ]);
    expect(getCitiesDomain(4, 0)).toEqual([['country_id', '=', 4]]);
  });

  test('_get_cities_fields_to_fetch (:74-75)', () => {
    expect(getCitiesFieldsToFetch()).toEqual(['id', 'name', 'zipcode', 'state_id']);
  });

  test('_get_vat_label (:97-98) country, company country, then VAT', () => {
    expect(getVatLabel({ vatLabel: 'GST' })).toBe('GST');
    expect(getVatLabel({ companyCountryVatLabel: 'IVA' })).toBe('IVA');
    expect(getVatLabel({})).toBe('VAT');
    expect(getVatLabel(null)).toBe('VAT');
  });
});

import { describe, expect, test } from 'bun:test';

import {
  PE_ADDRESS_FORMAT,
  PE_CITY_CODE_FIELD,
  PE_DISTRICT_MODEL,
  PE_DISTRICT_ORDER,
  PE_ENFORCE_CITIES,
  onchangePeCity,
  onchangePeDistrict,
  peAddressFormatFieldMapping,
  peFormattingAddressFields,
  peFrontendWritableFields,
  peMandatoryAddressFields,
  pePortalCityDistricts,
  pePortalMandatoryAddressFields,
} from '@odoo/addon-l10n-pe';

// Ported from odoo-old/addons/l10n_pe/models/res_partner.py:18-21,67-92,
// res_country.py:9-13, res_city.py:5-9, res_city_district.py:5-14,
// controllers/portal.py:10-38 and data/res_country_data.xml
// (Odoo 20 @ 67611077d3ee).

describe('Peru country and city data', () => {
  test('base.pe enforces cities and formats the district name', () => {
    expect(PE_ENFORCE_CITIES).toBe(true);
    expect(PE_ADDRESS_FORMAT).toBe(
      '%(street)s\n%(l10n_pe_district_name)s\n%(zip)s%(city)s\n%(state_name)s\n%(country_name)s',
    );
    expect(PE_CITY_CODE_FIELD).toBe('l10n_pe_code');
    expect(PE_DISTRICT_MODEL).toBe('l10n_pe.res.city.district');
    expect(PE_DISTRICT_ORDER).toBe('name');
  });

  test('the address format renders the district from l10n_pe_district', () => {
    expect(peAddressFormatFieldMapping({ country_name: 'country_id' })).toEqual({
      country_name: 'country_id',
      l10n_pe_district_name: 'l10n_pe_district',
    });
  });
});

describe('partner address helpers', () => {
  test('the district name joins the formatting fields', () => {
    expect(peFormattingAddressFields(['street', 'city'])).toEqual([
      'street',
      'city',
      'l10n_pe_district_name',
    ]);
  });

  test('the district is frontend-writable', () => {
    expect([...peFrontendWritableFields(['name'])]).toEqual(['name', 'l10n_pe_district']);
  });

  test('the district is mandatory only when company and address are PE', () => {
    const both = { companyCountryCode: 'PE', addressCountryCode: 'PE' };
    expect([...peMandatoryAddressFields(['zip'], both)]).toEqual(['zip', 'l10n_pe_district']);
    expect([...peMandatoryAddressFields([], { ...both, companyCountryCode: 'US' })]).toEqual([]);
    expect([...peMandatoryAddressFields([], { ...both, addressCountryCode: 'CL' })]).toEqual([]);
  });

  test('choosing a district sets its city', () => {
    expect(onchangePeDistrict({ districtId: 9, districtCityId: 5 })).toEqual({ cityId: 5 });
    // A district without a city clears the city, as Odoo assigns the empty value.
    expect(onchangePeDistrict({ districtId: 9, districtCityId: null })).toEqual({ cityId: null });
    expect(onchangePeDistrict({ districtId: null, districtCityId: 5 })).toBeNull();
  });

  test('changing the city clears a district of another city', () => {
    expect(onchangePeCity({ cityId: 5, districtCityId: 6 })).toEqual({ districtId: null });
    expect(onchangePeCity({ cityId: 5, districtCityId: 5 })).toBeNull();
    expect(onchangePeCity({ cityId: null, districtCityId: 6 })).toBeNull();
    expect(onchangePeCity({ cityId: 5, districtCityId: null })).toBeNull();
  });
});

describe('portal address helpers', () => {
  test('districts are searched by city, or all when there is no city', () => {
    expect(pePortalCityDistricts(5)).toEqual({
      domain: [['city_id', '=', 5]],
      fields: ['id', 'name', 'code'],
    });
    expect(pePortalCityDistricts(null)).toEqual({ domain: [], fields: ['id', 'name', 'code'] });
  });

  test('the portal district requirement takes the company rule as input', () => {
    expect([
      ...pePortalMandatoryAddressFields([], { isPeruCompany: true, addressCountryCode: 'PE' }),
    ]).toEqual(['l10n_pe_district']);
    expect([
      ...pePortalMandatoryAddressFields([], { isPeruCompany: false, addressCountryCode: 'PE' }),
    ]).toEqual([]);
    expect([
      ...pePortalMandatoryAddressFields([], { isPeruCompany: true, addressCountryCode: 'US' }),
    ]).toEqual([]);
  });
});

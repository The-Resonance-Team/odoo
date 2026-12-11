import { describe, expect, test } from 'bun:test';

import { computeAllowedWorkEntryTypeIds, getDefaultAttendanceWorkEntryTypeId } from '../index';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/res_company.py
//   _get_default_attendance_work_entry_type :13-26,
//   _compute_allowed_work_entry_type_ids :28-36.

const BELGIUM = 21n;
const USA = 233n;

describe('getDefaultAttendanceWorkEntryTypeId (_get_default_attendance_work_entry_type, :13-26)', () => {
  test("the 002.00 type of the company's country wins", () => {
    expect(
      getDefaultAttendanceWorkEntryTypeId({
        companyCountryCode: 'BE',
        envCompanyCountryCode: 'US',
        types: [
          { id: 1n, code: '002.00', countryId: USA, countryCode: 'US' },
          { id: 2n, code: '002.00', countryId: BELGIUM, countryCode: 'BE' },
        ],
        genericAttendanceTypeId: 9n,
      }),
    ).toBe(2n);
  });

  test('another code of the country is not the attendance type', () => {
    expect(
      getDefaultAttendanceWorkEntryTypeId({
        companyCountryCode: 'BE',
        envCompanyCountryCode: null,
        types: [{ id: 1n, code: 'LEAVE100', countryId: BELGIUM, countryCode: 'BE' }],
        genericAttendanceTypeId: 9n,
      }),
    ).toBe(9n);
  });

  test('no country on the company falls back to the environment company country', () => {
    expect(
      getDefaultAttendanceWorkEntryTypeId({
        companyCountryCode: null,
        envCompanyCountryCode: 'US',
        types: [{ id: 1n, code: '002.00', countryId: USA, countryCode: 'US' }],
        genericAttendanceTypeId: 9n,
      }),
    ).toBe(1n);
  });

  test('without a country type the generic attendance type is returned', () => {
    expect(
      getDefaultAttendanceWorkEntryTypeId({
        companyCountryCode: 'BE',
        envCompanyCountryCode: null,
        types: [],
        genericAttendanceTypeId: 9n,
      }),
    ).toBe(9n);
  });

  test('without any fallback there is no type', () => {
    expect(
      getDefaultAttendanceWorkEntryTypeId({
        companyCountryCode: null,
        envCompanyCountryCode: null,
        types: [],
      }),
    ).toBeNull();
  });
});

describe('computeAllowedWorkEntryTypeIds (_compute_allowed_work_entry_type_ids, :28-36)', () => {
  const types = [
    { id: 1n, code: 'GENERIC', countryId: null },
    { id: 2n, code: 'BE', countryId: BELGIUM },
    { id: 3n, code: 'US', countryId: USA },
  ];

  test('the types of the company country', () => {
    expect(
      computeAllowedWorkEntryTypeIds({
        companyCountryId: BELGIUM,
        envCompanyCountryId: USA,
        types,
      }),
    ).toEqual([2n]);
  });

  test('a country without types falls back to the generic ones', () => {
    expect(
      computeAllowedWorkEntryTypeIds({ companyCountryId: 5n, envCompanyCountryId: null, types }),
    ).toEqual([1n]);
  });

  test('no country at all gives the generic ones', () => {
    expect(
      computeAllowedWorkEntryTypeIds({ companyCountryId: null, envCompanyCountryId: null, types }),
    ).toEqual([1n]);
  });

  test('a company without country uses the environment company country', () => {
    expect(
      computeAllowedWorkEntryTypeIds({ companyCountryId: null, envCompanyCountryId: USA, types }),
    ).toEqual([3n]);
  });

  test('without any type the result is empty', () => {
    expect(
      computeAllowedWorkEntryTypeIds({
        companyCountryId: BELGIUM,
        envCompanyCountryId: null,
        types: [],
      }),
    ).toEqual([]);
  });
});

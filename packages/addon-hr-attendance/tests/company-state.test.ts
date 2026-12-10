import { describe, expect, test } from 'bun:test';
import {
  computeAttendanceKioskUrl,
  computeAttendanceWorkEntryTypeId,
  computePresenceControl,
  urlJoin,
} from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/res_company.py
// (pinned 67611077d3ee).

describe('url join', () => {
  test('exactly one slash between the parts', () => {
    expect(urlJoin('https://a', '/x')).toBe('https://a/x');
    expect(urlJoin('https://a/', '/x')).toBe('https://a/x');
    expect(urlJoin('https://a', 'x')).toBe('https://a/x');
    expect(urlJoin('https://a/', 'x')).toBe('https://a/x');
    expect(urlJoin('https://a', '')).toBe('https://a');
    expect(urlJoin('', '/x')).toBe('/x');
  });
});

describe('kiosk url', () => {
  // _compute_attendance_kiosk_url (:71-74).
  test('the key is appended to the base url', () => {
    expect(computeAttendanceKioskUrl({ baseUrl: 'https://odoo.example', kioskKey: 'abc' })).toBe(
      'https://odoo.example/hr_attendance/abc',
    );
  });
});

describe('attendance work entry type', () => {
  // _compute_attendance_work_entry_type_id (:76-93).
  const candidates = [
    { id: 5, countryCode: 'VN' },
    { id: 6, countryCode: 'US' },
    { id: 7, countryCode: 'VN' },
  ];

  test('the country type wins over the fallback', () => {
    expect(
      computeAttendanceWorkEntryTypeId({
        countryCodes: ['VN'],
        companyCountryCode: 'VN',
        currentTypeId: 1,
        fallbackTypeId: 1,
        candidates,
      }),
    ).toBe(7);
  });

  test('a manual type is kept', () => {
    expect(
      computeAttendanceWorkEntryTypeId({
        countryCodes: ['VN'],
        companyCountryCode: 'VN',
        currentTypeId: 3,
        fallbackTypeId: 1,
        candidates,
      }),
    ).toBe(3);
  });

  test('without a country type the fallback is used', () => {
    expect(
      computeAttendanceWorkEntryTypeId({
        countryCodes: ['VN'],
        companyCountryCode: 'BE',
        currentTypeId: null,
        fallbackTypeId: 1,
        candidates,
      }),
    ).toBe(1);
  });

  test('a country outside the recordset countries is ignored', () => {
    expect(
      computeAttendanceWorkEntryTypeId({
        countryCodes: ['US'],
        companyCountryCode: 'VN',
        currentTypeId: null,
        fallbackTypeId: 1,
        candidates,
      }),
    ).toBe(1);
  });
});

describe('presence control', () => {
  // _check_hr_presence_control (:110-124).
  test('at install login control implies attendance control', () => {
    expect(
      computePresenceControl({
        atInstall: true,
        presenceControlLogin: true,
        presenceControlAttendance: false,
      }),
    ).toEqual({ presenceControlLogin: true, presenceControlAttendance: true });
  });

  test('at uninstall attendance control falls back to login', () => {
    expect(
      computePresenceControl({
        atInstall: false,
        presenceControlLogin: false,
        presenceControlAttendance: true,
      }),
    ).toEqual({ presenceControlLogin: true, presenceControlAttendance: false });
  });

  test('other states are unchanged', () => {
    expect(
      computePresenceControl({
        atInstall: true,
        presenceControlLogin: false,
        presenceControlAttendance: false,
      }),
    ).toEqual({ presenceControlLogin: false, presenceControlAttendance: false });
  });
});

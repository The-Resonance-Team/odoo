import { describe, expect, test } from 'bun:test';

import {
  COUNTRY_ID_ERROR,
  checkCodeUnicity,
  checkCountryId,
  computeResourceCalendarSelectable,
  copyWorkEntryTypeCode,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_work_entry_type.py
//   _check_code_unicity :54-97, _check_country_id :100-103,
//   copy_data :105-111, _compute_resource_calendar_selectable :114-116.

const BELGIUM = 21n;
const USA = 233n;

describe('checkCodeUnicity (_check_code_unicity, :54-97)', () => {
  // Odoo test_duplicate_work_entry_type_same_country: two creates with the same
  // code and country raise UserError.
  test('a second type with the same code and country is rejected', () => {
    const message = checkCodeUnicity({
      records: [{ id: 2n, code: 'test123', name: 'Test we type', countryId: BELGIUM }],
      existingRecords: [
        { id: 1n, code: 'test123', name: 'Test we type', countryId: BELGIUM },
        { id: 2n, code: 'test123', name: 'Test we type', countryId: BELGIUM },
      ],
    });
    expect(message).toBe(
      'Cannot insert "Test we type": Time type "Test we type" of code "test123" already exists for country "".',
    );
  });

  // Same test: creating the two duplicates in one create() rejects them inside
  // self before any search.
  test('duplicates inside the same batch are rejected, one per country', () => {
    expect(
      checkCodeUnicity({
        records: [
          { id: 3n, code: 'test456', name: 'Test we type', countryId: null },
          { id: 4n, code: 'test456', name: 'Test we type', countryId: null },
        ],
        existingRecords: [],
      }),
    ).toBe(
      'You cannot create more than one time type of code "test456" for the same country (All)',
    );
  });

  test('the batch message names the country when there is one', () => {
    expect(
      checkCodeUnicity({
        records: [
          { id: 3n, code: 'test456', name: 'A', countryId: BELGIUM, countryName: 'Belgium' },
          { id: 4n, code: 'test456', name: 'B', countryId: BELGIUM, countryName: 'Belgium' },
        ],
        existingRecords: [],
      }),
    ).toBe(
      'You cannot create more than one time type of code "test456" for the same country (Belgium)',
    );
  });

  // Odoo test_duplicate_work_entry_type_all_countries: country_id False.
  test('a second type with the same code and no country is rejected', () => {
    expect(
      checkCodeUnicity({
        records: [{ id: 2n, code: 'test123', name: 'Test we type', countryId: null }],
        existingRecords: [{ id: 1n, code: 'test123', name: 'Test we type', countryId: null }],
      }),
    ).toBe(
      'Cannot insert "Test we type": Time type "Test we type" of code "test123", with no country assigned, already exists.',
    );
  });

  // Odoo test_unique_work_entry_types: the same code may exist once per country.
  test('the same code in different countries is allowed', () => {
    expect(
      checkCodeUnicity({
        records: [{ id: 3n, code: 'test123', name: 'Test we type', countryId: USA }],
        existingRecords: [
          { id: 1n, code: 'test123', name: 'Test we type', countryId: BELGIUM },
          { id: 2n, code: 'test123', name: 'Test we type', countryId: null },
          { id: 3n, code: 'test123', name: 'Test we type', countryId: USA },
        ],
      }),
    ).toBeNull();
  });

  test('a batch of the same code for three different countries is allowed', () => {
    expect(
      checkCodeUnicity({
        records: [
          { id: 4n, code: 'test456', name: 'Test we type', countryId: null },
          { id: 5n, code: 'test456', name: 'Test we type', countryId: USA },
          { id: 6n, code: 'test456', name: 'Test we type', countryId: BELGIUM },
        ],
        existingRecords: [],
      }),
    ).toBeNull();
  });

  test('records being written are excluded from the search, as id not in self', () => {
    expect(
      checkCodeUnicity({
        records: [{ id: 7n, code: 'X', name: 'Mine', countryId: BELGIUM }],
        existingRecords: [{ id: 7n, code: 'X', name: 'Mine', countryId: BELGIUM }],
      }),
    ).toBeNull();
  });
});

describe('checkCountryId (_check_country_id, :100-103)', () => {
  test('a calendar of another country than the type is rejected', () => {
    expect(checkCountryId([{ countryId: BELGIUM, calendarCountryIds: [USA] }])).toBe(
      COUNTRY_ID_ERROR,
    );
  });

  test('matching countries pass', () => {
    expect(checkCountryId([{ countryId: BELGIUM, calendarCountryIds: [BELGIUM] }])).toBeNull();
  });

  test('a calendar without a country never fails the recordset difference', () => {
    // Odoo: work_entry_types.resource_calendar_attendance_ids.calendar_id.country_id - country_id
    // A calendar with no country contributes no record, so only set countries are compared.
    expect(checkCountryId([{ countryId: BELGIUM, calendarCountryIds: [] }])).toBeNull();
  });
});

describe('copyWorkEntryTypeCode (copy_data, :105-111)', () => {
  // Odoo test_copy_work_entry_type_generates_unique_code: the copy code starts
  // with "MYTEST_".
  test('a copy appends an underscore and 6 hex digits', () => {
    const code = copyWorkEntryTypeCode({
      code: 'MYTEST',
      hasCodeDefault: false,
      uuidHex: '0123456789abcdef0123456789abcdef',
    });
    expect(code).toBe('MYTEST_012345');
    expect(code.startsWith('MYTEST_')).toBe(true);
  });

  test('a code given in the copy defaults is kept', () => {
    expect(copyWorkEntryTypeCode({ code: 'MYTEST', hasCodeDefault: true, uuidHex: '0123' })).toBe(
      'MYTEST',
    );
  });
});

describe('computeResourceCalendarSelectable (_compute_resource_calendar_selectable, :114-116)', () => {
  test('working time is selectable', () => {
    expect(computeResourceCalendarSelectable('working_time')).toBe(true);
  });

  test('an absence is not selectable', () => {
    expect(computeResourceCalendarSelectable('absence')).toBe(false);
  });
});

import { describe, expect, test } from 'bun:test';

import type { WorkEntryType } from '../index';
import {
  COUNTRY_ID_ERROR,
  checkCodeUnicity,
  checkCountryId,
  computeResourceCalendarSelectable,
  copyWorkEntryTypeCode,
  getBypassingWorkEntryTypeCodes,
  getDefaultWorkEntryTypeId,
  getIntervalLeaveWorkEntryType,
  getIntervalWorkEntryType,
  getLeaveWorkEntryType,
  getLeaveWorkEntryTypeDates,
  getMoreValsAttendanceInterval,
  getMoreValsLeaveInterval,
  getNoWetOrWetMatch,
  getValidLeaveIntervals,
} from '../index';
import { attendance, intervals, leave, utc } from './fixtures';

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

// Cases derived from Odoo 20 hr_version.py:20-133 and :210-253
// (pinned 67611077d3ee). No Odoo unit test covers these helpers directly;
// each case follows the source branch it cites.

const types: readonly WorkEntryType[] = [
  { id: 1n, code: '002.00', countryCode: 'BE', countAs: 'working_time' },
  { id: 2n, code: '002.00', countryCode: 'CN', countAs: 'working_time' },
  { id: 3n, code: 'LEAVE', countryCode: null, countAs: 'absence' },
];

describe('_get_default_work_entry_type_id', () => {
  test('the 002.00 type of the version country wins', () => {
    expect(
      getDefaultWorkEntryTypeId({
        countryCode: 'BE',
        workEntryTypes: types,
        genericAttendanceWorkEntryTypeId: 9n,
      }),
    ).toBe(1n);
    expect(
      getDefaultWorkEntryTypeId({
        countryCode: 'CN',
        workEntryTypes: types,
        genericAttendanceWorkEntryTypeId: 9n,
      }),
    ).toBe(2n);
  });

  test('without a country type, the generic attendance type is used', () => {
    expect(
      getDefaultWorkEntryTypeId({
        countryCode: 'FR',
        workEntryTypes: types,
        genericAttendanceWorkEntryTypeId: 9n,
      }),
    ).toBe(9n);
  });

  test('no type at all returns null (Odoo False)', () => {
    expect(
      getDefaultWorkEntryTypeId({
        countryCode: 'FR',
        workEntryTypes: types,
        genericAttendanceWorkEntryTypeId: null,
      }),
    ).toBeNull();
  });
});

describe('_get_interval_work_entry_type', () => {
  const interval = (records = [attendance(5n, null)]) =>
    [utc(2024, 0, 1, 8), utc(2024, 0, 1, 12), records] as const;

  test('the first payload record type wins', () => {
    expect(getIntervalWorkEntryType(interval([attendance(5n, 3n)]), 9n)).toBe(3n);
  });

  test('an unset payload type falls back to the default', () => {
    expect(getIntervalWorkEntryType(interval(), 9n)).toBe(9n);
  });

  test('an empty payload falls back to the default', () => {
    expect(getIntervalWorkEntryType([utc(2024, 0, 1), utc(2024, 0, 1), []], 9n)).toBe(9n);
  });
});

describe('_get_no_wet_or_wet_match', () => {
  test('a leave without type matches any entry type', () => {
    expect(getNoWetOrWetMatch({ workEntryTypeId: null }, 3n)).toBe(true);
  });

  test('the same type matches, another does not', () => {
    expect(getNoWetOrWetMatch({ workEntryTypeId: 3n }, 3n)).toBe(true);
    expect(getNoWetOrWetMatch({ workEntryTypeId: 4n }, 3n)).toBe(false);
  });
});

describe('base extension hooks', () => {
  test('_get_more_vals_* and _get_bypassing_work_entry_type_codes are empty', () => {
    const interval = [utc(2024, 0, 1), utc(2024, 0, 1, 8), [attendance(1n)]] as const;
    expect(getMoreValsAttendanceInterval(interval)).toEqual([]);
    expect(getMoreValsLeaveInterval(interval, [])).toEqual([]);
    expect(getBypassingWorkEntryTypeCodes()).toEqual([]);
  });
});

describe('_get_leave_work_entry_type_dates', () => {
  test('delegates to _get_leave_work_entry_type by default', () => {
    expect(getLeaveWorkEntryType(leave({ id: 1n, workEntryTypeId: 3n }))).toBe(3n);
    expect(
      getLeaveWorkEntryTypeDates(
        leave({ id: 1n, workEntryTypeId: 3n }),
        utc(2024, 0, 1),
        utc(2024, 0, 2),
        7n,
      ),
    ).toBe(3n);
  });

  test('an override receives the slice and the employee', () => {
    const seen: unknown[] = [];
    const result = getLeaveWorkEntryTypeDates(
      leave({ id: 1n, workEntryTypeId: 3n }),
      utc(2024, 0, 1),
      utc(2024, 0, 2),
      7n,
      (record, from, to, employeeId) => {
        seen.push(record.id, from, to, employeeId);
        return 4n;
      },
    );
    expect(result).toBe(4n);
    expect(seen).toEqual([1n, utc(2024, 0, 1), utc(2024, 0, 2), 7n]);
  });
});

describe('_get_interval_leave_work_entry_type', () => {
  const values = { employeeId: 7n, genericLeaveWorkEntryTypeId: 99n };
  const leaveInterval = (
    start: Date,
    stop: Date,
    records = [leave({ id: 1n, workEntryTypeId: 3n })],
  ) => [start, stop, records] as const;

  test('the type of the leave containing the interval', () => {
    const leaves = [leaveInterval(utc(2024, 0, 1), utc(2024, 0, 5))];
    expect(
      getIntervalLeaveWorkEntryType([utc(2024, 0, 2), utc(2024, 0, 3), []], leaves, [], values),
    ).toBe(3n);
  });

  test('no containing leave falls back to the generic leave type', () => {
    const leaves = [leaveInterval(utc(2024, 0, 1), utc(2024, 0, 2))];
    expect(
      getIntervalLeaveWorkEntryType([utc(2024, 0, 2), utc(2024, 0, 5), []], leaves, [], values),
    ).toBe(99n);
  });

  test('the first record of a merged payload is read', () => {
    const leaves = [
      leaveInterval(utc(2024, 0, 1), utc(2024, 0, 5), [
        leave({ id: 1n, workEntryTypeId: 3n }),
        leave({ id: 2n, workEntryTypeId: 4n }),
      ]),
    ];
    expect(
      getIntervalLeaveWorkEntryType([utc(2024, 0, 2), utc(2024, 0, 3), []], leaves, [], values),
    ).toBe(3n);
  });

  test('a containing leave with an empty payload is skipped', () => {
    const leaves = [
      leaveInterval(utc(2024, 0, 1), utc(2024, 0, 5), []),
      leaveInterval(utc(2024, 0, 1), utc(2024, 0, 5), [leave({ id: 2n, workEntryTypeId: 4n })]),
    ];
    expect(
      getIntervalLeaveWorkEntryType([utc(2024, 0, 2), utc(2024, 0, 3), []], leaves, [], values),
    ).toBe(4n);
  });
});

describe('_get_valid_leave_intervals', () => {
  test('the base module keeps the interval unchanged', () => {
    const interval = [utc(2024, 0, 1), utc(2024, 0, 2), [leave({ id: 1n })]] as const;
    expect(getValidLeaveIntervals(intervals([]), interval)).toEqual([interval]);
  });
});

import { describe, expect, test } from 'bun:test';
import {
  computeVersionDates,
  computeVersionPeriodState,
  isInContract,
  isOverlappingPeriod,
} from '@odoo/addon-hr';

// Odoo 20 source: odoo-old/addons/hr/models/hr_version.py:760-793 (_compute_dates).
describe('computeVersionDates', () => {
  test('without a contract the version runs until the day before the next active version', () => {
    expect(
      computeVersionDates({
        dateVersion: '2020-01-01',
        employeeVersionDates: ['2020-01-01', '2020-06-01'],
      }),
    ).toEqual({ dateStart: '2020-01-01', dateEnd: '2020-05-31' });
  });

  test('date_start is date_version when the contract starts earlier', () => {
    expect(
      computeVersionDates({
        dateVersion: '2020-03-01',
        contractDateStart: '2020-01-01',
        employeeVersionDates: ['2020-03-01'],
      }).dateStart,
    ).toBe('2020-03-01');
  });

  test('date_start is the contract start when it is later than date_version', () => {
    expect(
      computeVersionDates({
        dateVersion: '2020-01-01',
        contractDateStart: '2020-02-01',
        employeeVersionDates: ['2020-01-01'],
      }).dateStart,
    ).toBe('2020-02-01');
  });

  test('date_end is capped by the contract end', () => {
    expect(
      computeVersionDates({
        dateVersion: '2020-01-01',
        contractDateEnd: '2020-06-30',
        employeeVersionDates: ['2020-01-01', '2021-01-01'],
      }).dateEnd,
    ).toBe('2020-06-30');
  });

  test('date_end is the day before the next version when the contract runs longer', () => {
    expect(
      computeVersionDates({
        dateVersion: '2020-01-01',
        contractDateEnd: '2020-12-31',
        employeeVersionDates: ['2020-01-01', '2020-06-01'],
      }).dateEnd,
    ).toBe('2020-05-31');
  });

  test('the last version of an open-ended contract has no date_end', () => {
    expect(
      computeVersionDates({
        dateVersion: '2020-01-01',
        employeeVersionDates: ['2020-01-01'],
      }).dateEnd,
    ).toBeNull();
  });

  test('the last version of a fixed-term contract ends with the contract', () => {
    expect(
      computeVersionDates({
        dateVersion: '2020-01-01',
        contractDateEnd: '2020-12-31',
        employeeVersionDates: ['2020-01-01'],
      }).dateEnd,
    ).toBe('2020-12-31');
  });

  test('the next version is found whatever the input order', () => {
    expect(
      computeVersionDates({
        dateVersion: '2020-01-01',
        employeeVersionDates: ['2021-01-01', '2020-06-01', '2020-01-01'],
      }).dateEnd,
    ).toBe('2020-05-31');
  });
});

// Odoo 20 source: hr_version.py:517-532 (_compute_is_current, _compute_is_past,
// _compute_is_future). Case: odoo-old/addons/hr/tests/test_hr_version.py:1139-1148
// (test_is_current_after_a_new_version).
describe('computeVersionPeriodState', () => {
  test('an older version becomes past and no longer current when a new one starts', () => {
    expect(
      computeVersionPeriodState({
        dateStart: '2026-01-01',
        dateEnd: '2026-01-31',
        today: '2026-03-01',
      }),
    ).toEqual({ isCurrent: false, isPast: true, isFuture: false });
  });

  test('the running version is current', () => {
    expect(
      computeVersionPeriodState({ dateStart: '2026-02-01', dateEnd: null, today: '2026-03-01' }),
    ).toEqual({ isCurrent: true, isPast: false, isFuture: false });
  });

  test('a version starting later is future', () => {
    expect(
      computeVersionPeriodState({ dateStart: '2027-01-01', dateEnd: null, today: '2026-03-01' }),
    ).toEqual({ isCurrent: false, isPast: false, isFuture: true });
  });

  test('both bounds are inclusive', () => {
    expect(
      computeVersionPeriodState({
        dateStart: '2026-03-01',
        dateEnd: '2026-03-01',
        today: '2026-03-01',
      }),
    ).toEqual({ isCurrent: true, isPast: false, isFuture: false });
  });
});

// Odoo 20 source: hr_version.py:538-555 (_is_in_contract).
// Case: odoo-old/addons/hr/tests/test_hr_version.py:387-416 (test_in_out_contract).
describe('isInContract', () => {
  const version = (contractDateStart: string | null, dateEnd: string | null = null) => ({
    contractDateStart,
    dateStart: '2020-01-01',
    dateEnd,
    date: '2020-01-01',
  });

  test('without a contract start the version is never in contract', () => {
    for (const date of ['2010-01-01', '2020-01-01', '2030-01-01']) {
      expect(isInContract({ ...version(null), date })).toBe(false);
    }
  });

  test('a permanent contract is in contract from its start', () => {
    expect(isInContract({ ...version('2020-01-01'), date: '2010-01-01' })).toBe(false);
    expect(isInContract({ ...version('2020-01-01'), date: '2020-01-01' })).toBe(true);
    expect(isInContract({ ...version('2020-01-01'), date: '2030-01-01' })).toBe(true);
  });

  test('a fixed-term contract is in contract between its dates, ends included', () => {
    expect(isInContract({ ...version('2020-01-01', '2029-12-31'), date: '2010-01-01' })).toBe(
      false,
    );
    expect(isInContract({ ...version('2020-01-01', '2029-12-31'), date: '2020-01-01' })).toBe(true);
    expect(isInContract({ ...version('2020-01-01', '2029-12-31'), date: '2029-12-31' })).toBe(true);
    expect(isInContract({ ...version('2020-01-01', '2029-12-31'), date: '2030-01-01' })).toBe(
      false,
    );
  });

  test('an older version of a running contract is not in contract after its own end', () => {
    expect(
      isInContract({
        contractDateStart: '2020-01-01',
        dateStart: '2020-01-01',
        dateEnd: '2020-12-31',
        date: '2021-06-01',
      }),
    ).toBe(false);
  });
});

// Odoo 20 source: hr_version.py:573-589 (_is_overlapping_period).
describe('isOverlappingPeriod', () => {
  const input = {
    contractDateStart: '2020-01-01' as string | null,
    dateStart: '2020-01-01',
    dateEnd: '2020-12-31' as string | null,
    dateFrom: '2019-06-01' as string | null,
    dateTo: '2020-05-31' as string | null,
  };

  test('no contract start or a missing period bound gives false', () => {
    expect(isOverlappingPeriod({ ...input, contractDateStart: null })).toBe(false);
    expect(isOverlappingPeriod({ ...input, dateFrom: null })).toBe(false);
    expect(isOverlappingPeriod({ ...input, dateTo: null })).toBe(false);
  });

  test('a period before the version does not overlap', () => {
    expect(isOverlappingPeriod({ ...input, dateFrom: '2018-01-01', dateTo: '2019-12-31' })).toBe(
      false,
    );
  });

  test('a period ending inside the version overlaps', () => {
    expect(isOverlappingPeriod(input)).toBe(true);
  });

  test('a period starting inside the version overlaps', () => {
    expect(isOverlappingPeriod({ ...input, dateFrom: '2020-06-01', dateTo: '2021-05-31' })).toBe(
      true,
    );
  });

  test('touching days are inclusive', () => {
    expect(isOverlappingPeriod({ ...input, dateFrom: '2020-12-31', dateTo: '2021-01-01' })).toBe(
      true,
    );
  });

  test('an open-ended version overlaps any later period', () => {
    expect(
      isOverlappingPeriod({
        ...input,
        dateEnd: null,
        dateFrom: '2030-01-01',
        dateTo: '2030-12-31',
      }),
    ).toBe(true);
  });

  test('it bounds on date_end, not on the contract end', () => {
    expect(
      isOverlappingPeriod({
        ...input,
        contractDateStart: '2020-01-01',
        dateEnd: '2020-12-31',
        dateFrom: '2020-07-01',
        dateTo: '2020-07-31',
      }),
    ).toBe(true);
  });
});

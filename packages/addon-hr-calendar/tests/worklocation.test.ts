import { describe, expect, test } from 'bun:test';

import {
  DAYS,
  computeDayWeekString,
  findWorklocationEmployeeIds,
  getEmployeeLocationInfo,
  getWorklocation,
  getWorklocationExceptionsDomain,
} from '../index';
import type {
  DayField,
  WorkLocationEmployee,
  WorkLocationException,
  WorkLocationRef,
} from '../index';

// Odoo 20 sources (pinned 67611077d3ee):
//   odoo-old/addons/hr/models/hr_employee_location.py:7  (DAYS)
//   odoo-old/addons/hr_calendar/models/hr_employee.py:14-50
//   odoo-old/addons/hr_calendar/models/res_partner.py:255-259
//   odoo-old/addons/hr_calendar/wizard/homework_location_wizard.py:21-48

const emptyLocation: WorkLocationRef = { id: null, name: null, locationType: null };

const locationsWith = (
  overrides: Partial<Record<DayField, WorkLocationRef>>,
): Record<DayField, WorkLocationRef> => {
  const locations = {} as Record<DayField, WorkLocationRef>;
  for (const day of DAYS) {
    locations[day] = overrides[day] ?? emptyLocation;
  }
  return locations;
};

const employee = (overrides: Partial<WorkLocationEmployee>): WorkLocationEmployee => ({
  id: 1,
  userId: 10,
  userPartnerId: 20,
  workContactId: 21,
  name: 'Employee A',
  locations: locationsWith({}),
  ...overrides,
});

describe('DAYS (hr_employee_location.py:7)', () => {
  test('Monday first, Sunday last', () => {
    expect(DAYS).toEqual([
      'monday_location_id',
      'tuesday_location_id',
      'wednesday_location_id',
      'thursday_location_id',
      'friday_location_id',
      'saturday_location_id',
      'sunday_location_id',
    ]);
  });
});

describe('getWorklocation (_get_worklocation, hr_employee.py:14-50)', () => {
  test('the weekly location per day and the exceptions of the period', () => {
    const office: WorkLocationRef = { id: 5, name: 'Office', locationType: 'office' };
    const home: WorkLocationRef = { id: 6, name: 'Home', locationType: 'home' };
    const exceptions: WorkLocationException[] = [
      {
        id: 50,
        employeeId: 1,
        date: '2024-01-02',
        workLocationName: 'Home',
        workLocationId: 6,
        workLocationType: 'home',
      },
      {
        id: 51,
        employeeId: 1,
        date: '2024-01-03',
        workLocationName: 'Office',
        workLocationId: 5,
        workLocationType: 'office',
      },
    ];
    const result = getWorklocation(
      [
        employee({
          locations: locationsWith({ monday_location_id: office, tuesday_location_id: home }),
        }),
      ],
      exceptions,
    );
    const info = result.get(1)!;
    expect(info).toMatchObject({
      userId: 10,
      employeeId: 1,
      partnerId: 20,
      employeeName: 'Employee A',
    });
    expect(info.days.monday_location_id).toEqual({
      locationType: 'office',
      locationName: 'Office',
      workLocationId: 5,
    });
    expect(info.days.tuesday_location_id).toEqual({
      locationType: 'home',
      locationName: 'Home',
      workLocationId: 6,
    });
    expect(info.days.wednesday_location_id).toEqual({
      locationType: null,
      locationName: null,
      workLocationId: null,
    });
    expect(info.exceptions).toEqual({
      '2024-01-02': {
        hrEmployeeLocationId: 50,
        locationType: 'home',
        locationName: 'Home',
        workLocationId: 6,
      },
      '2024-01-03': {
        hrEmployeeLocationId: 51,
        locationType: 'office',
        locationName: 'Office',
        workLocationId: 5,
      },
    });
  });

  test('the partner is the user partner, else the work contact', () => {
    const result = getWorklocation(
      [
        employee({ id: 1, userPartnerId: 20 }),
        employee({ id: 2, userPartnerId: null, workContactId: 22 }),
      ],
      [],
    );
    expect(result.get(1)!.partnerId).toBe(20);
    expect(result.get(2)!.partnerId).toBe(22);
  });

  test('no exception leaves the exceptions key out', () => {
    const result = getWorklocation([employee({})], []);
    expect(result.get(1)).not.toHaveProperty('exceptions');
  });
});

describe('getWorklocationExceptionsDomain (hr_employee.py:31-35)', () => {
  test('the employees and the inclusive date bounds', () => {
    expect(getWorklocationExceptionsDomain([1, 2], '2024-01-01', '2024-01-31')).toEqual([
      ['employee_id', 'in', [1, 2]],
      ['date', '>=', '2024-01-01'],
      ['date', '<=', '2024-01-31'],
    ]);
  });
});

describe('findWorklocationEmployeeIds (res_partner.py:255-259)', () => {
  const employees = [
    { id: 1, workContactId: 20, companyId: 7 },
    { id: 2, workContactId: 20, companyId: 8 },
    { id: 3, workContactId: 21, companyId: 7 },
    { id: 4, workContactId: null, companyId: 7 },
  ];

  test('work contacts of the partners in the current company', () => {
    expect(findWorklocationEmployeeIds([20, 21], 7, employees)).toEqual([1, 3]);
    expect(findWorklocationEmployeeIds([20], 7, employees)).toEqual([1]);
  });

  test('another company or no partner matches nothing', () => {
    expect(findWorklocationEmployeeIds([20], 9, employees)).toEqual([]);
    expect(findWorklocationEmployeeIds([], 7, employees)).toEqual([]);
  });
});

describe('getEmployeeLocationInfo (homework_location_wizard.py:37-48)', () => {
  test('the wizard employee wins over the context default and the user', () => {
    expect(
      getEmployeeLocationInfo({
        employeeId: 3,
        contextDefaultEmployeeId: 2,
        currentUserEmployeeId: 1,
        date: '2024-01-01',
        existingExceptionIds: [9],
      }),
    ).toEqual({ employeeId: 3, exceptionIds: [9], dayField: 'monday_location_id' });
  });

  test('the context default wins over the current user employee', () => {
    expect(
      getEmployeeLocationInfo({
        employeeId: null,
        contextDefaultEmployeeId: 2,
        currentUserEmployeeId: 1,
        date: '2024-01-01',
        existingExceptionIds: [],
      }).employeeId,
    ).toBe(2);
  });

  test('the current user employee is the last fallback', () => {
    expect(
      getEmployeeLocationInfo({
        employeeId: null,
        contextDefaultEmployeeId: null,
        currentUserEmployeeId: 1,
        date: '2024-01-01',
        existingExceptionIds: [],
      }).employeeId,
    ).toBe(1);
  });

  test('the day field follows the weekday, Monday first', () => {
    const dayField = (date: string): DayField =>
      getEmployeeLocationInfo({
        employeeId: 1,
        contextDefaultEmployeeId: null,
        currentUserEmployeeId: null,
        date,
        existingExceptionIds: [],
      }).dayField;
    expect(dayField('2024-01-01')).toBe('monday_location_id');
    expect(dayField('2024-01-07')).toBe('sunday_location_id');
  });
});

describe('computeDayWeekString (homework_location_wizard.py:21-24)', () => {
  test('the English weekday name, empty without a date', () => {
    expect(computeDayWeekString('2024-01-01')).toBe('Monday');
    expect(computeDayWeekString('2024-01-07')).toBe('Sunday');
    expect(computeDayWeekString(null)).toBe('');
  });
});

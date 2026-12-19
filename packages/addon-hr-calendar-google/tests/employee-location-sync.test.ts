import { describe, expect, test } from 'bun:test';

import type { ExistingWorkLocation, GoogleWorkingLocationEvent } from '../index';
import { dayFieldForDate, planWorkingLocationSync, workLocationKey } from '../index';

// Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:33-68
// (_sync_employee_locations) and :56, :63-64 for the weekday fields. The first
// plan is transcribed from
// odoo-old/addons/hr_calendar_google/tests/test_work_location_sync.py:39-113.

function event(overrides: Partial<GoogleWorkingLocationEvent> = {}): GoogleWorkingLocationEvent {
  return {
    eventType: 'workingLocation',
    start: { date: '2025-04-28', dateTime: null },
    ...overrides,
  };
}

// hr/data/hr_data.xml:81-91 ships Home, Office and Other.
const defaultLocations: ExistingWorkLocation[] = [
  { id: 1, locationType: 'home', name: 'Home' },
  { id: 2, locationType: 'office', name: 'Office' },
  { id: 3, locationType: 'other', name: 'Other' },
];

const officeRef = { locationType: 'office', name: 'Odoo Farm 1: R&D Vidange Office' } as const;
const homeRef = { locationType: 'home', name: 'Home' } as const;
const customRef = { locationType: 'other', name: 'Odoo Louvain-la-Neuve Office' } as const;

const officeEvent = event({
  start: { date: '2025-04-28', dateTime: null },
  workingLocationProperties: {
    type: 'officeLocation',
    officeLocation: { label: 'Odoo Farm 1: R&D Vidange Office' },
  },
});
const homeEvent = event({
  start: { date: '2025-04-29', dateTime: null },
  workingLocationProperties: { type: 'homeOffice', homeOffice: { label: 'Home' } },
});
const customEvent = event({
  start: { date: '2025-04-30', dateTime: null },
  workingLocationProperties: {
    type: 'customLocation',
    customLocation: { label: 'Odoo Louvain-la-Neuve Office' },
  },
});
const customSameEvent = event({
  start: { date: '2025-05-01', dateTime: null },
  workingLocationProperties: {
    type: 'customLocation',
    customLocation: { label: 'Odoo Louvain-la-Neuve Office' },
  },
});

describe('dayFieldForDate (google_sync.py:56,63-64)', () => {
  test('maps Monday through Sunday in Odoo order', () => {
    expect(
      [
        '2025-04-28',
        '2025-04-29',
        '2025-04-30',
        '2025-05-01',
        '2025-05-02',
        '2025-05-03',
        '2025-05-04',
      ].map(dayFieldForDate),
    ).toEqual([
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

describe('planWorkingLocationSync (google_sync.py:33-68)', () => {
  test('the Odoo test payload creates the two missing locations and maps the weekdays', () => {
    // test_work_location_sync.py:94-113: +2 locations (Home exists) and
    // Monday office, Tuesday home, Wednesday/Thursday custom.
    const plan = planWorkingLocationSync({
      events: [officeEvent, homeEvent, customEvent, customSameEvent],
      existingLocations: defaultLocations,
    });
    expect(plan.toCreate).toEqual([officeRef, customRef]);
    expect(plan.updates).toEqual({
      monday_location_id: officeRef,
      tuesday_location_id: homeRef,
      wednesday_location_id: customRef,
      thursday_location_id: customRef,
    });
  });

  test('an existing location is not created again', () => {
    // test_work_location_sync.py:106-108 searches the custom location back.
    const plan = planWorkingLocationSync({
      events: [officeEvent, customEvent],
      existingLocations: [...defaultLocations, { id: 4, ...customRef }],
    });
    expect(plan.toCreate).toEqual([officeRef]);
    expect(plan.updates.wednesday_location_id).toEqual(customRef);
  });

  test('the same name with another type is a different location', () => {
    // google_sync.py:42 keys on (location_type, name).
    const plan = planWorkingLocationSync({
      events: [customEvent],
      existingLocations: [{ id: 5, locationType: 'home', name: customRef.name }],
    });
    expect(plan.toCreate).toEqual([customRef]);
  });

  test('a later location group overwrites the same weekday', () => {
    // google_sync.py:57-64 assigns in group order.
    const homeMonday = event({
      start: { date: '2025-04-28' },
      workingLocationProperties: { type: 'homeOffice' },
    });
    const plan = planWorkingLocationSync({
      events: [officeEvent, homeMonday],
      existingLocations: defaultLocations,
    });
    expect(plan.updates).toEqual({ monday_location_id: homeRef });
  });

  test('a datetime start uses its written date', () => {
    const plan = planWorkingLocationSync({
      events: [
        event({
          start: { date: null, dateTime: '2025-04-29T23:30:00-05:00' },
          workingLocationProperties: { type: 'homeOffice' },
        }),
      ],
      existingLocations: defaultLocations,
    });
    expect(plan.updates).toEqual({ tuesday_location_id: homeRef });
  });

  test('an event without a start date leaves the weekday untouched', () => {
    // google_sync.py:61-62 (`if dt_str`).
    const plan = planWorkingLocationSync({
      events: [
        event({
          start: null,
          workingLocationProperties: { type: 'homeOffice' },
        }),
      ],
      existingLocations: defaultLocations,
    });
    expect(plan.updates).toEqual({});
    expect(plan.toCreate).toEqual([]);
  });

  test('non working-location events give an empty plan', () => {
    const plan = planWorkingLocationSync({
      events: [{ eventType: 'default', start: { date: '2025-04-28' } }],
      existingLocations: defaultLocations,
    });
    expect(plan).toEqual({ toCreate: [], updates: {} });
  });
});

describe('workLocationKey (google_sync.py:42,47,52,58)', () => {
  test('the identity is the type and name pair', () => {
    expect(workLocationKey({ locationType: 'home', name: 'Home' })).toBe(
      workLocationKey({ locationType: 'home', name: 'Home' }),
    );
    expect(workLocationKey({ locationType: 'home', name: 'Home' })).not.toBe(
      workLocationKey({ locationType: 'office', name: 'Home' }),
    );
  });
});

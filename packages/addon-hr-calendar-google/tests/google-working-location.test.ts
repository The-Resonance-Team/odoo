import { describe, expect, test } from 'bun:test';

import type { GoogleWorkingLocationEvent } from '../index';
import {
  getEventStartDate,
  getWorkingLocationData,
  groupWorkingLocationEvents,
  isWorkingLocationEvent,
  partitionWorkingLocationEvents,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py.
// Event payloads: odoo-old/addons/hr_calendar_google/tests/test_work_location_sync.py:25-92.

function workingLocationEvent(
  overrides: Partial<GoogleWorkingLocationEvent> = {},
): GoogleWorkingLocationEvent {
  return {
    eventType: 'workingLocation',
    start: { date: '2025-04-28', dateTime: null },
    ...overrides,
  };
}

describe('getWorkingLocationData (google_sync.py:22-31)', () => {
  test('an office location keeps its label', () => {
    // test_work_location_sync.py:47-52.
    expect(
      getWorkingLocationData(
        workingLocationEvent({
          workingLocationProperties: {
            type: 'officeLocation',
            officeLocation: { label: 'Odoo Farm 1: R&D Vidange Office' },
          },
        }),
      ),
    ).toEqual({ locationType: 'office', name: 'Odoo Farm 1: R&D Vidange Office' });
  });

  test('an office location without a label is Office', () => {
    // google_sync.py:30 (the env._('Office') default).
    expect(
      getWorkingLocationData(
        workingLocationEvent({
          workingLocationProperties: { type: 'officeLocation', officeLocation: {} },
        }),
      ),
    ).toEqual({ locationType: 'office', name: 'Office' });
  });

  test('a home office is Home whatever its label', () => {
    // google_sync.py:27-28 ignores the homeOffice label; :60-65 carries one.
    expect(
      getWorkingLocationData(
        workingLocationEvent({
          workingLocationProperties: { type: 'homeOffice', homeOffice: { label: 'My house' } },
        }),
      ),
    ).toEqual({ locationType: 'home', name: 'Home' });
  });

  test('a custom location keeps its label', () => {
    // test_work_location_sync.py:68-79.
    expect(
      getWorkingLocationData(
        workingLocationEvent({
          workingLocationProperties: {
            type: 'customLocation',
            customLocation: { label: 'Odoo Louvain-la-Neuve Office' },
          },
        }),
      ),
    ).toEqual({ locationType: 'other', name: 'Odoo Louvain-la-Neuve Office' });
  });

  test('a custom location without a label is Custom', () => {
    // google_sync.py:26 (the env._('Custom') default).
    expect(
      getWorkingLocationData(
        workingLocationEvent({
          workingLocationProperties: { type: 'customLocation', customLocation: {} },
        }),
      ),
    ).toEqual({ locationType: 'other', name: 'Custom' });
  });

  test('an explicit null label stays null', () => {
    // dict.get('label', default) returns None when the key exists with None.
    expect(
      getWorkingLocationData(
        workingLocationEvent({
          workingLocationProperties: {
            type: 'customLocation',
            customLocation: { label: null },
          },
        }),
      ),
    ).toEqual({ locationType: 'other', name: null });
  });

  test('another type has no location data', () => {
    // google_sync.py:31.
    expect(
      getWorkingLocationData(
        workingLocationEvent({ workingLocationProperties: { type: 'default' } }),
      ),
    ).toBeNull();
  });

  test('a missing properties block has no location data', () => {
    expect(getWorkingLocationData(workingLocationEvent())).toBeNull();
  });
});

describe('working-location filtering (google_sync.py:10-20)', () => {
  const office = workingLocationEvent();
  const meeting: GoogleWorkingLocationEvent = {
    eventType: 'default',
    start: { date: '2025-04-28' },
  };

  test('isWorkingLocationEvent reads eventType', () => {
    // google_sync.py:13 and :19.
    expect(isWorkingLocationEvent(office)).toBe(true);
    expect(isWorkingLocationEvent(meeting)).toBe(false);
    expect(isWorkingLocationEvent({})).toBe(false);
  });

  test('the partition keeps order on both sides', () => {
    const custom = workingLocationEvent({
      workingLocationProperties: { type: 'customLocation' },
    });
    expect(partitionWorkingLocationEvents([office, meeting, custom])).toEqual({
      workingLocationEvents: [office, custom],
      otherEvents: [meeting],
    });
  });

  test('no events gives empty sides', () => {
    expect(partitionWorkingLocationEvents([])).toEqual({
      workingLocationEvents: [],
      otherEvents: [],
    });
  });
});

describe('groupWorkingLocationEvents (google_sync.py:36-40)', () => {
  test('events naming the same location share one group', () => {
    // test_work_location_sync.py:81-92: two custom events with the same label.
    const first = workingLocationEvent({
      workingLocationProperties: {
        type: 'customLocation',
        customLocation: { label: 'Office A' },
      },
    });
    const second = workingLocationEvent({
      start: { date: '2025-05-01' },
      workingLocationProperties: {
        type: 'customLocation',
        customLocation: { label: 'Office A' },
      },
    });
    const groups = groupWorkingLocationEvents([first, second]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.location).toEqual({ locationType: 'other', name: 'Office A' });
    expect(groups[0]?.events).toEqual([first, second]);
  });

  test('groups keep first-seen order', () => {
    const home = workingLocationEvent({
      workingLocationProperties: { type: 'homeOffice' },
    });
    const office = workingLocationEvent({
      workingLocationProperties: {
        type: 'officeLocation',
        officeLocation: { label: 'Office' },
      },
    });
    const custom = workingLocationEvent({
      workingLocationProperties: {
        type: 'customLocation',
        customLocation: { label: 'Custom place' },
      },
    });
    expect(
      groupWorkingLocationEvents([home, office, custom]).map((group) => group.location),
    ).toEqual([
      { locationType: 'home', name: 'Home' },
      { locationType: 'office', name: 'Office' },
      { locationType: 'other', name: 'Custom place' },
    ]);
  });

  test('an event without a name is skipped', () => {
    // google_sync.py:39 (`if location_data[1]`).
    const unnamed = workingLocationEvent({
      workingLocationProperties: {
        type: 'customLocation',
        customLocation: { label: null },
      },
    });
    const unknownType = workingLocationEvent({
      workingLocationProperties: { type: 'default' },
    });
    expect(groupWorkingLocationEvents([unnamed, unknownType])).toEqual([]);
  });
});

describe('getEventStartDate (google_sync.py:61-63)', () => {
  test('an all-day date is used as is', () => {
    expect(getEventStartDate(workingLocationEvent())).toBe('2025-04-28');
  });

  test('a datetime keeps its written date, whatever the offset', () => {
    // datetime.fromisoformat(...).date() ignores the offset.
    expect(
      getEventStartDate(
        workingLocationEvent({
          start: { date: null, dateTime: '2025-04-29T23:30:00-05:00' },
        }),
      ),
    ).toBe('2025-04-29');
  });

  test('the date wins over the datetime', () => {
    // `e.start.get('date') or e.start.get('dateTime')`.
    expect(
      getEventStartDate(
        workingLocationEvent({
          start: { date: '2025-04-28', dateTime: '2025-04-29T10:00:00' },
        }),
      ),
    ).toBe('2025-04-28');
  });

  test('a missing start has no date', () => {
    expect(getEventStartDate({})).toBeNull();
    expect(getEventStartDate(workingLocationEvent({ start: null }))).toBeNull();
    expect(
      getEventStartDate(workingLocationEvent({ start: { date: null, dateTime: null } })),
    ).toBeNull();
  });
});

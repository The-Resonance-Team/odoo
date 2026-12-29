import { describe, expect, it } from 'bun:test';

import {
  MICROSOFT_EVENT_SYNCED_FIELDS,
  MICROSOFT_RECURRENCE_SYNCED_FIELDS,
  checkOldEventUpdateRequired,
  checkValuesToSync,
  classifyOdoo2Microsoft,
  computeCreateNeedSyncM,
  computeEventMicrosoftSyncDomain,
  computeMicrosoftSyncStatus,
  computeNeedSyncMWrite,
  computeRemoveSyncIdValues,
  computeSettingsFieldsBlacklist,
  extendMicrosoftDomain,
  getPostSyncValues,
} from '../index';

describe('sync field decisions', () => {
  it('recognizes synced event fields', () => {
    expect(checkValuesToSync({ name: 'x' })).toBe(true);
    expect(checkValuesToSync({ unrelated: 1 })).toBe(false);
    expect(MICROSOFT_EVENT_SYNCED_FIELDS.has('videocall_location')).toBe(true);
    expect(MICROSOFT_RECURRENCE_SYNCED_FIELDS.has('rrule')).toBe(true);
  });

  it('marks need_sync_m on write when active sync and synced field changed', () => {
    expect(
      computeNeedSyncMWrite({ name: 'n' }, MICROSOFT_EVENT_SYNCED_FIELDS, 'sync_active'),
    ).toEqual({ name: 'n', need_sync_m: true });
    expect(
      computeNeedSyncMWrite(
        { name: 'n', need_sync_m: false },
        MICROSOFT_EVENT_SYNCED_FIELDS,
        'sync_active',
      ),
    ).toEqual({ name: 'n', need_sync_m: false });
    expect(
      computeNeedSyncMWrite({ name: 'n' }, MICROSOFT_EVENT_SYNCED_FIELDS, 'sync_paused'),
    ).toEqual({ name: 'n' });
  });

  it('forces need_sync_m false on create when user sync stopped', () => {
    expect(computeCreateNeedSyncM({ name: 'n' }, true)).toEqual({ name: 'n', need_sync_m: false });
    expect(computeCreateNeedSyncM({ name: 'n' }, false)).toEqual({ name: 'n' });
  });
});

describe('sync status', () => {
  it('computes Microsoft sync status with pause precedence', () => {
    expect(computeMicrosoftSyncStatus({ isPaused: true, hasToken: true, stopped: false })).toBe(
      'sync_paused',
    );
    expect(computeMicrosoftSyncStatus({ isPaused: false, hasToken: true, stopped: false })).toBe(
      'sync_active',
    );
    expect(computeMicrosoftSyncStatus({ isPaused: false, hasToken: false, stopped: true })).toBe(
      'sync_stopped',
    );
    expect(computeMicrosoftSyncStatus({ isPaused: false, hasToken: false, stopped: false })).toBe(
      'sync_active',
    );
  });
});

describe('odoo2microsoft classification', () => {
  it('classifies deletes, updates and new inserts', () => {
    const plan = classifyOdoo2Microsoft([
      {
        id: 1,
        active: false,
        microsoftId: 'm1',
        msUniversalEventId: 'u1',
        needSyncM: true,
        isDraft: false,
      },
      {
        id: 2,
        active: true,
        microsoftId: 'm2',
        msUniversalEventId: 'u2',
        needSyncM: true,
        isDraft: false,
      },
      {
        id: 3,
        active: true,
        microsoftId: null,
        msUniversalEventId: null,
        needSyncM: true,
        isDraft: false,
      },
      {
        id: 4,
        active: true,
        microsoftId: null,
        msUniversalEventId: null,
        needSyncM: true,
        isDraft: true,
      },
      {
        id: 5,
        active: true,
        microsoftId: 'm5',
        msUniversalEventId: 'u5',
        needSyncM: false,
        isDraft: false,
      },
    ]);
    expect(plan.deleteIds).toEqual([1]);
    expect(plan.updatedIds).toEqual([2]);
    expect(plan.newIds).toEqual([3]);
  });
});

describe('sync helpers', () => {
  it('builds post-sync and remove-sync values', () => {
    expect(getPostSyncValues({ microsoftId: 'm', msUniversalEventId: 'u' })).toEqual({
      microsoft_id: 'm',
      ms_universal_event_id: 'u',
      need_sync_m: false,
    });
    expect(computeRemoveSyncIdValues()).toEqual({
      microsoft_id: false,
      ms_universal_event_id: false,
      need_sync_m: false,
    });
  });

  it('extends domain with lower bound', () => {
    expect(extendMicrosoftDomain([['user_id', '=', 1]], null)).toEqual([['user_id', '=', 1]]);
    expect(extendMicrosoftDomain([['user_id', '=', 1]], '2026-01-01 00:00:00')).toEqual([
      ['stop', '>=', '2026-01-01 00:00:00'],
      ['user_id', '=', 1],
    ]);
  });

  it('builds event sync domain with default calendar fallback', () => {
    expect(
      computeEventMicrosoftSyncDomain({ calendarIds: [1, 2], defaultCalendarId: null }),
    ).toEqual([['calendar_id', 'in', [1, 2]]]);
    expect(computeEventMicrosoftSyncDomain({ calendarIds: [1], defaultCalendarId: 1 })).toEqual([
      '|',
      ['calendar_id', '=', false],
      '&',
      ['calendar_id', 'in', [1]],
      ['calendar_id', '=', 1],
    ]);
  });

  it('checks old event update condition', () => {
    const lowerBound = new Date('2026-01-01T00:00:00Z');
    expect(
      checkOldEventUpdateRequired({
        lowerBound,
        stop: new Date('2026-02-01T00:00:00Z'),
        recurrenceStops: null,
        updateTimeDiffMs: 0,
      }),
    ).toBe(true);
    expect(
      checkOldEventUpdateRequired({
        lowerBound,
        stop: new Date('2025-01-01T00:00:00Z'),
        recurrenceStops: null,
        updateTimeDiffMs: 0,
      }),
    ).toBe(false);
    expect(
      checkOldEventUpdateRequired({
        lowerBound,
        stop: new Date('2025-01-01T00:00:00Z'),
        recurrenceStops: null,
        updateTimeDiffMs: 60 * 60 * 1000,
      }),
    ).toBe(true);
  });

  it('extends settings blacklist', () => {
    expect(computeSettingsFieldsBlacklist(['a'])).toEqual([
      'a',
      'microsoft_calendar_sync_token',
      'microsoft_synchronization_stopped',
      'microsoft_last_sync_date',
    ]);
  });
});

import { describe, expect, it } from 'bun:test';

import {
  filterCancelledEvents,
  getMicrosoftEventIcalUid,
  getMicrosoftEventId,
  getMicrosoftIds,
  getMicrosoftUids,
  getOrganizerEmailNormalized,
  getRecurrence,
  isCancelled,
  isRecurrence,
  isRecurrenceOutlier,
  isRecurrent,
  isRecurrentNotMaster,
  isRemoved,
  resolveOwnerId,
} from '../index';

describe('microsoft event classification', () => {
  it('detects series master and recurrent instances', () => {
    const master = { id: 'm1', type: 'seriesMaster' };
    const instance = { id: 'i1', type: 'occurrence', seriesMasterId: 'm1' };
    const single = { id: 's1', type: 'singleInstance' };

    expect(isRecurrence(master)).toBe(true);
    expect(isRecurrent(master)).toBe(true);
    expect(isRecurrentNotMaster(master)).toBe(false);

    expect(isRecurrence(instance)).toBe(false);
    expect(isRecurrent(instance)).toBe(true);
    expect(isRecurrentNotMaster(instance)).toBe(true);

    expect(isRecurrent(single)).toBe(false);
  });

  it('detects cancelled and removed events', () => {
    expect(isCancelled({ isCancelled: true })).toBe(true);
    expect(isRemoved({ '@removed': { reason: 'deleted' } })).toBe(true);
    expect(isCancelled({ '@removed': { reason: 'deleted' } })).toBe(true);
    expect(isCancelled({ isCancelled: false })).toBe(false);
  });

  it('detects recurrence outliers (exceptions)', () => {
    expect(isRecurrenceOutlier({ type: 'exception' })).toBe(true);
    expect(isRecurrenceOutlier({ type: 'occurrence' })).toBe(false);
  });

  it('filters cancelled events preserving order', () => {
    const events = [
      { id: '1', isCancelled: false },
      { id: '2', isCancelled: true },
      { id: '3', '@removed': { reason: 'deleted' } },
    ];
    expect(filterCancelledEvents(events).map((e) => e.id)).toEqual(['2', '3']);
  });

  it('exposes ids and uids', () => {
    const events = [
      { id: 'a', iCalUId: 'u1' },
      { id: 'b', iCalUId: 'u2' },
    ];
    expect(getMicrosoftEventId(events[0]!)).toBe('a');
    expect(getMicrosoftEventIcalUid(events[0]!)).toBe('u1');
    expect(getMicrosoftIds(events)).toEqual(['a', 'b']);
    expect(getMicrosoftUids(events)).toEqual(['u1', 'u2']);
  });
});

describe('getRecurrence', () => {
  it('returns empty object when no recurrence payload', () => {
    expect(getRecurrence({ id: 'x' })).toEqual({});
  });

  it('maps absolute monthly endDate recurrence to Odoo values', () => {
    const event = {
      recurrence: {
        pattern: { type: 'absoluteMonthly', interval: 1, dayOfMonth: 15, index: 'first' },
        range: { type: 'endDate', endDate: '2026-12-31', numberOfOccurrences: null },
      },
    };
    const r = getRecurrence(event);
    expect(r.rrule_type).toBe('monthly');
    expect(r.end_type).toBe('end_date');
    expect(r.interval).toBe(1);
    expect(r.day).toBe(15);
    expect(r.month_by).toBe('date');
    expect(r.until).toBe('2026-12-31');
  });

  it('maps relative yearly numbered recurrence with weekdays and byday', () => {
    const event = {
      recurrence: {
        pattern: {
          type: 'relativeYearly',
          interval: 2,
          dayOfMonth: null,
          index: 'last',
          daysOfWeek: ['monday', 'friday'],
        },
        range: { type: 'numbered', numberOfOccurrences: 10, endDate: null },
      },
    };
    const r = getRecurrence(event);
    expect(r.rrule_type).toBe('yearly');
    expect(r.end_type).toBe('count');
    expect(r.count).toBe(10);
    expect(r.byday).toBe('-1');
    expect(r.month_by).toBe('day');
    expect(r.mon).toBe(true);
    expect(r.fri).toBe(true);
    expect(r.tue).toBe(false);
    expect(r.weekday).toBe('MON');
  });
});

describe('owner resolution', () => {
  it('prefers organizer as current user', () => {
    expect(
      resolveOwnerId({
        isOrganizer: true,
        organizerEmailNormalized: 'a@b.com',
        userIdByEmail: 2,
        currentUserId: 1,
      }),
    ).toBe(1);
  });

  it('resolves by normalized organizer email', () => {
    expect(
      resolveOwnerId({
        isOrganizer: false,
        organizerEmailNormalized: 'a@b.com',
        userIdByEmail: 2,
        currentUserId: 1,
      }),
    ).toBe(2);
  });

  it('returns null when no organizer email or no matching user', () => {
    expect(
      resolveOwnerId({
        isOrganizer: false,
        organizerEmailNormalized: null,
        userIdByEmail: null,
        currentUserId: 1,
      }),
    ).toBeNull();
    expect(
      resolveOwnerId({
        isOrganizer: false,
        organizerEmailNormalized: 'x@y.com',
        userIdByEmail: null,
        currentUserId: 1,
      }),
    ).toBeNull();
  });

  it('extracts organizer email normalized fallback', () => {
    expect(
      getOrganizerEmailNormalized({
        organizer: { emailAddress: { address: ' Alice@Example.COM ' } },
      }),
    ).toBe('alice@example.com');
    expect(getOrganizerEmailNormalized({})).toBeNull();
  });
});

import { describe, expect, it } from 'bun:test';

import {
  getMicrosoftUpdateItemOrder,
  hasRecurrenceOverlapping,
  isMatchTimeslot,
  isMicrosoftInsertionBlocked,
  shouldBlockOrganizerSyncStoppedUpdate,
  shouldBlockOrganizerUpdate,
  shouldBlockOrganizerValidation,
} from '../index';

describe('organizer validation', () => {
  it('blocks non-organizer/recurrence updates when sync is active on existing event', () => {
    expect(
      shouldBlockOrganizerValidation({
        isEventNew: false,
        userSyncStatus: 'sync_active',
        recurrency: true,
        eventMicrosoftSyncActive: true,
        eventUserId: 1,
        currentUserId: 1,
      }),
    ).toBe(true);

    expect(
      shouldBlockOrganizerValidation({
        isEventNew: false,
        userSyncStatus: 'sync_active',
        recurrency: false,
        eventMicrosoftSyncActive: false,
        eventUserId: 2,
        currentUserId: 1,
      }),
    ).toBe(true);

    expect(
      shouldBlockOrganizerValidation({
        isEventNew: true,
        userSyncStatus: 'sync_active',
        recurrency: true,
        eventMicrosoftSyncActive: false,
        eventUserId: 2,
        currentUserId: 1,
      }),
    ).toBe(false);
  });

  it('blocks organizer change when old organizer synced and event synchronized', () => {
    expect(
      shouldBlockOrganizerUpdate({
        organizerChanged: true,
        oldOrganizerMicrosoftSyncActive: true,
        eventIsSynchronized: true,
        skipOrganizerUpdateCheck: false,
      }),
    ).toBe(true);
    expect(
      shouldBlockOrganizerUpdate({
        organizerChanged: true,
        oldOrganizerMicrosoftSyncActive: true,
        eventIsSynchronized: true,
        skipOrganizerUpdateCheck: true,
      }),
    ).toBe(false);
  });

  it('blocks updates when organizer sync is stopped for a synced event', () => {
    expect(
      shouldBlockOrganizerSyncStoppedUpdate({
        hasUniversalId: true,
        oldEventUpdateCheck: false,
        organizerMicrosoftSyncActive: false,
        eventUserId: 7,
        currentUserId: 7,
      }),
    ).toBe(true);
  });
});

describe('timeslot matching', () => {
  it('matches timed slots within one second', () => {
    const a = new Date('2026-04-20T10:00:00.000Z');
    const b = new Date('2026-04-20T10:00:00.500Z');
    const end = new Date('2026-04-20T11:00:00.000Z');
    expect(isMatchTimeslot(a, end, b, end, false)).toBe(true);
    expect(isMatchTimeslot(a, end, new Date('2026-04-20T10:00:02.000Z'), end, false)).toBe(false);
  });

  it('matches all-day slots by UTC date', () => {
    expect(
      isMatchTimeslot(
        new Date('2026-04-20T00:00:00Z'),
        new Date('2026-04-21T00:00:00Z'),
        new Date('2026-04-20T05:00:00Z'),
        new Date('2026-04-21T23:00:00Z'),
        true,
      ),
    ).toBe(true);
  });
});

describe('insertion and ordering', () => {
  it('blocks insertion when sender is not the base event owner', () => {
    expect(
      isMicrosoftInsertionBlocked({ hasBaseEvent: true, baseEventUserId: 2, senderUserId: 1 }),
    ).toBe(true);
    expect(
      isMicrosoftInsertionBlocked({ hasBaseEvent: true, baseEventUserId: 1, senderUserId: 1 }),
    ).toBe(false);
    expect(
      isMicrosoftInsertionBlocked({ hasBaseEvent: false, baseEventUserId: null, senderUserId: 1 }),
    ).toBe(false);
  });

  it('orders organizer synced event first', () => {
    const events = [
      { id: 1, userId: 1, microsoftSyncActive: true, isOrganizer: true },
      { id: 2, userId: 2, microsoftSyncActive: true, isOrganizer: false },
    ];
    expect(getMicrosoftUpdateItemOrder(events[0]!, events)).toBe('first');
    expect(getMicrosoftUpdateItemOrder(events[1]!, events)).toBe('first');
    expect(
      getMicrosoftUpdateItemOrder(
        { id: 3, userId: 3, microsoftSyncActive: false, isOrganizer: false },
        events,
      ),
    ).toBe('last');
  });
});

describe('recurrence overlap', () => {
  it('detects overlapping ranges', () => {
    expect(
      hasRecurrenceOverlapping({
        newRange: 5,
        newFirstStart: new Date('2026-05-01T00:00:00Z'),
        existing: [{ range: 10, firstStart: new Date('2026-04-01T00:00:00Z') }],
      }),
    ).toBe(true);
    expect(
      hasRecurrenceOverlapping({
        newRange: 5,
        newFirstStart: new Date('2026-08-01T00:00:00Z'),
        existing: [{ range: 2, firstStart: new Date('2026-04-01T00:00:00Z') }],
      }),
    ).toBe(false);
  });
});

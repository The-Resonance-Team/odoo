import { describe, expect, it } from 'bun:test';

import {
  ATTENDEE_CONVERTER_M2O,
  ATTENDEE_CONVERTER_O2M,
  computeAttendeeCommandsFromMicrosoft,
  computeMicrosoftEventValues,
  computeOdooEventValuesFromMicrosoft,
  computeOdooRecurrenceValuesFromMicrosoft,
  computeReminderCommandsFromMicrosoft,
  isFullSyncRequired,
  isTeamsVideocallLocation,
  reminderSpec,
} from '../index';

describe('attendee converters', () => {
  it('maps Odoo states to Microsoft and back', () => {
    expect(ATTENDEE_CONVERTER_O2M.needsAction).toBe('notresponded');
    expect(ATTENDEE_CONVERTER_M2O.organizer).toBe('accepted');
    expect(ATTENDEE_CONVERTER_M2O.tentativelyAccepted).toBe('tentative');
  });
});

describe('computeMicrosoftEventValues', () => {
  it('builds a basic timed event payload', () => {
    const payload = computeMicrosoftEventValues(
      new Set([
        'name',
        'start',
        'date_end',
        'stop',
        'allday',
        'location',
        'user_id',
        'attendee_ids',
        'show_as',
        'privacy',
      ]),
      {
        name: 'Demo',
        descriptionHtml: '<p>x</p>',
        allday: false,
        start: new Date('2026-04-20T10:00:00Z'),
        stop: new Date('2026-04-20T11:00:00Z'),
        startDateIso: '2026-04-20',
        stopDateIso: '2026-04-20',
        location: 'Room 1',
        needVideoCall: false,
        videocallLocation: null,
        alarmDurationMinutes: null,
        userEmail: 'u@example.com',
        userDisplayName: 'User',
        isOrganizer: true,
        attendees: [
          { email: 'u@example.com', displayName: 'User', state: 'accepted', isCurrentUser: true },
          {
            email: 'a@example.com',
            displayName: 'Alice',
            state: 'needsAction',
            isCurrentUser: false,
          },
        ],
        privacy: 'public',
        calendarDefaultPrivacy: null,
        showAs: 'busy',
        active: true,
        microsoftRecurrenceMasterId: null,
        isSeriesMaster: false,
      },
    );

    expect(payload.subject).toBe('Demo');
    expect((payload.start as any).dateTime).toContain('2026-04-20T10:00:00');
    expect((payload.location as any).displayName).toBe('Room 1');
    expect((payload.organizer as any).emailAddress.address).toBe('u@example.com');
    expect((payload.attendees as any[]).length).toBe(1);
    expect((payload.attendees as any[])[0].status.response).toBe('notresponded');
    expect(payload.sensitivity).toBe('normal');
  });

  it('marks all-day end as next day and sets cancellation', () => {
    const payload = computeMicrosoftEventValues(
      new Set(['allday', 'start', 'date_end', 'stop', 'active']),
      {
        name: null,
        descriptionHtml: null,
        allday: true,
        start: new Date('2026-04-20T00:00:00Z'),
        stop: new Date('2026-04-20T00:00:00Z'),
        startDateIso: '2026-04-20',
        stopDateIso: '2026-04-20',
        location: null,
        needVideoCall: false,
        videocallLocation: null,
        alarmDurationMinutes: null,
        userEmail: null,
        userDisplayName: null,
        isOrganizer: false,
        attendees: [],
        privacy: null,
        calendarDefaultPrivacy: null,
        showAs: null,
        active: false,
        microsoftRecurrenceMasterId: null,
        isSeriesMaster: false,
      },
    );
    expect((payload.end as any).dateTime).toBe('2026-04-21');
    expect(payload.isCancelled).toBe(true);
  });
});

describe('computeOdooEventValuesFromMicrosoft', () => {
  it('maps a Microsoft event to Odoo values', () => {
    const values = computeOdooEventValuesFromMicrosoft({
      event: {
        id: 'mid',
        iCalUId: 'uid',
        subject: 'Hello',
        body: { content: '<p>body</p>' },
        location: { displayName: 'Office' },
        sensitivity: 'private',
        isAllDay: false,
        start: { dateTime: '2026-04-20T10:00:00Z' },
        end: { dateTime: '2026-04-20T11:00:00Z' },
        showAs: 'free',
        type: 'singleInstance',
        isOnlineMeeting: true,
        onlineMeeting: { joinUrl: 'https://teams.microsoft.com/l/meetup/1' },
      },
      organizerUserId: 5,
      defaultCalendarId: 9,
      existingPartnerCommands: [],
      existingAttendeeCommands: [],
      alarmCommands: [],
      withIds: true,
      create: true,
    });
    expect(values.name).toBe('Hello');
    expect(values.user_id).toBe(5);
    expect(values.calendar_id).toBe(9);
    expect(values.privacy).toBe('private');
    expect(values.show_as).toBe('free');
    expect(values.microsoft_id).toBe('mid');
    expect(values.ms_universal_event_id).toBe('uid');
    expect(values.videocall_location).toBe('https://teams.microsoft.com/l/meetup/1');
  });

  it('marks follow_recurrence false for exceptions', () => {
    const values = computeOdooEventValuesFromMicrosoft({
      event: {
        type: 'exception',
        seriesMasterId: 'master',
        start: { dateTime: '2026-04-20T10:00:00Z' },
        end: { dateTime: '2026-04-20T11:00:00Z' },
      },
      organizerUserId: null,
      defaultCalendarId: null,
      existingPartnerCommands: [],
      existingAttendeeCommands: [],
      alarmCommands: [],
      withIds: false,
      create: false,
    });
    expect(values.recurrency).toBe(true);
    expect(values.follow_recurrence).toBe(false);
  });
});

describe('attendee/reminder commands', () => {
  it('updates existing attendee and removes stale ones', () => {
    const res = computeAttendeeCommandsFromMicrosoft({
      microsoftAttendees: [{ email: 'a@example.com', name: 'A', response: 'accepted' }],
      existingAttendees: [
        { id: 1, partnerId: 10, emailNormalized: 'a@example.com' },
        { id: 2, partnerId: 20, emailNormalized: 'b@example.com' },
      ],
      partnersByEmail: { 'a@example.com': { id: 10, name: 'A' } },
      currentUserEmailNormalized: 'u@example.com',
      currentUserPartnerId: 99,
      currentUserResponse: null,
      eventMatchedInOdoo: true,
    });
    expect(res.attendeeCommands).toContainEqual([1, 1, { state: 'accepted' }]);
    expect(res.attendeeCommands).toContainEqual([2, 2]);
    expect(res.partnerCommands).toContainEqual([3, 20]);
  });

  it('computes reminder specs', () => {
    expect(reminderSpec(0).name).toBe('Notification - At time of event');
    expect(reminderSpec(30)).toEqual({
      duration: 30,
      interval: 'minutes',
      name: 'Notification - 30 Minutes',
    });
    expect(reminderSpec(60)).toEqual({
      duration: 1,
      interval: 'hours',
      name: 'Notification - 1 Hours',
    });
    expect(reminderSpec(1440)).toEqual({
      duration: 1,
      interval: 'days',
      name: 'Notification - 1 Days',
    });
  });

  it('produces reminder removal when disabled', () => {
    expect(
      computeReminderCommandsFromMicrosoft({
        isReminderOn: false,
        reminderMinutesBeforeStart: null,
        existingAlarmId: null,
        existingAlarmMatches: false,
        eventNotificationAlarmIds: [3, 4],
      }),
    ).toEqual([
      [3, 3],
      [3, 4],
    ]);
  });
});

describe('service and recurrence helpers', () => {
  it('detects full sync required codes', () => {
    expect(isFullSyncRequired('fullSyncRequired')).toBe(true);
    expect(isFullSyncRequired('SyncStateNotFound')).toBe(true);
    expect(isFullSyncRequired('other')).toBe(false);
  });

  it('detects teams URL', () => {
    expect(isTeamsVideocallLocation('https://teams.microsoft.com/l/meetup/1')).toBe(true);
    expect(isTeamsVideocallLocation('https://meet.google.com/abc')).toBe(false);
  });

  it('maps recurrence values with ids', () => {
    const v = computeOdooRecurrenceValuesFromMicrosoft(
      {
        id: 'rid',
        iCalUId: 'ruid',
        recurrence: { pattern: { type: 'daily', interval: 1 }, range: { type: 'noEnd' } },
      },
      { withIds: true },
    );
    expect(v.microsoft_id).toBe('rid');
    expect(v.ms_universal_event_id).toBe('ruid');
    expect(v.rrule_type).toBe('daily');
  });
});

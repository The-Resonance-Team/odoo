import { describe, expect, test } from 'bun:test';
import { getEventTimeData, getLocationDisplaySchedule, type LocationTrack } from '../index';

// Mirrors odoo-old/addons/website_event_track/tests/test_location_display.py
// TestLocationDisplay.test_location_display_schedule with the event timezone
// set to UTC (the timezone conversion itself is tested in track-time).
const eventId = 1;
const locationId = 1;
const base = new Date('2026-03-05T00:00:00Z');

function at(hours: number, minutes = 0, day = 5): Date {
  return new Date(Date.UTC(2026, 2, day, hours, minutes));
}

function track(
  id: number,
  hours: number,
  durationHours: number,
  extra: Partial<LocationTrack> = {},
): LocationTrack {
  const date = at(hours);
  return {
    id,
    eventId,
    locationId,
    isPublished: true,
    date,
    dateEnd: new Date(date.getTime() + durationHours * 3_600_000),
    ...extra,
  };
}

const tracks = [
  track(101, 8, 1),
  track(102, 10, 1),
  track(103, 12, 0.5),
  track(104, 13, 0.5),
  track(105, 14, 0.5),
  track(106, 14.5, 0.5),
  track(107, 10.5, 0.5, { isPublished: false }),
  track(108, 9, 1, { date: at(9, 0, 6), dateEnd: at(10, 0, 6) }),
  track(109, 10, 1, { locationId: 2, date: at(10, 0, 6), dateEnd: at(11, 0, 6) }),
];

function scheduleAt(
  now: Date,
  extra: { locationId?: number; locationName?: string; upcoming?: number } = {},
) {
  const timeData = getEventTimeData({ now, dateTz: 'UTC' });
  return getLocationDisplaySchedule({
    eventId,
    eventName: 'My Event',
    locationId: extra.locationId ?? locationId,
    locationName: extra.locationName ?? 'Main Stage',
    tracks,
    upcomingTrackCount: extra.upcoming ?? 3,
    timeData,
  });
}

describe('location display schedule', () => {
  test('midnight bounds of the event day', () => {
    const timeData = getEventTimeData({ now: at(10, 15), dateTz: 'UTC' });
    expect(timeData.eventTz).toBe('UTC');
    expect(timeData.todayStart).toEqual(base);
    expect(timeData.tomorrowStart).toEqual(at(0, 0, 6));
  });

  test('live track with the upcoming tracks', () => {
    const schedule = scheduleAt(at(10, 15));
    expect(schedule.liveTrack?.id).toBe(102);
    expect(schedule.liveStatus).toBe('live');
    expect(schedule.locationName).toBe('Main Stage');
    expect(schedule.upcomingTracks.map((entry) => entry.id)).toEqual([103, 104, 105]);
    expect(schedule.nextTrack?.id).toBe(103);
  });

  test('the upcoming count follows the event setting', () => {
    expect(scheduleAt(at(10, 15), { upcoming: 4 }).upcomingTracks.map((entry) => entry.id)).toEqual(
      [103, 104, 105, 106],
    );
  });

  test('a gap between tracks', () => {
    const schedule = scheduleAt(at(11, 30));
    expect(schedule.liveTrack).toBeNull();
    expect(schedule.liveStatus).toBe('gap');
  });

  test('finished today, next track tomorrow', () => {
    const schedule = scheduleAt(at(15));
    expect(schedule.upcomingTracks).toEqual([]);
    expect(schedule.liveStatus).toBe('finished');
    expect(schedule.nextTrack?.id).toBe(108);
  });

  test('another location has nothing today but its next track', () => {
    const schedule = scheduleAt(at(10, 15), { locationId: 2, locationName: 'Tomorrow Stage' });
    expect(schedule.liveStatus).toBe('none');
    expect(schedule.nextTrack?.id).toBe(109);
  });

  test('a past day has no track and falls back to the event name', () => {
    const schedule = scheduleAt(at(0, 0, 7));
    expect(schedule.liveStatus).toBe('none');
    expect(schedule.locationName).toBe('My Event');
  });
});

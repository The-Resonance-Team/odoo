// Pure ports of the location display controller.
// Source: odoo-old/addons/website_event_track/controllers/location_display.py
// (pinned 67611077d3ee):
//   _get_event_time_data          :12-24
//   _get_location_display_schedule :26-59
// The HTTP routes, the record searches and the template rendering are the
// caller's. Localized labels (babel) are a gap.
import { calendarDayInTimeZone, nextDay, zonedWallTimeToUtc } from './time-zone';

export interface EventTimeData {
  readonly now: Date;
  readonly eventTz: string;
  /** The same instant; Odoo keeps it as an aware datetime in the event tz. */
  readonly localNow: Date;
  /** UTC instants of local midnight today and tomorrow in the event tz. */
  readonly todayStart: Date;
  readonly tomorrowStart: Date;
}

/** `_get_event_time_data` (:12-24): midnight bounds of the event's local day. */
export function getEventTimeData(input: {
  readonly now: Date;
  readonly dateTz: string | null;
}): EventTimeData {
  const eventTz = input.dateTz || 'UTC';
  const today = calendarDayInTimeZone(input.now, eventTz);
  return {
    now: input.now,
    eventTz,
    localNow: input.now,
    todayStart: zonedWallTimeToUtc(today, { hour: 0, minute: 0 }, eventTz),
    tomorrowStart: zonedWallTimeToUtc(nextDay(today), { hour: 0, minute: 0 }, eventTz),
  };
}

export interface LocationTrack {
  readonly id: number;
  readonly eventId: number;
  readonly locationId: number | null;
  readonly isPublished: boolean;
  readonly date: Date | null;
  readonly dateEnd: Date | null;
}

export type LocationLiveStatus = 'none' | 'live' | 'gap' | 'finished';

export interface LocationDisplaySchedule {
  readonly liveTrack: LocationTrack | null;
  readonly liveStatus: LocationLiveStatus;
  readonly locationName: string;
  readonly nextTrack: LocationTrack | null;
  readonly upcomingTracks: readonly LocationTrack[];
}

/**
 * `_get_location_display_schedule` (:26-59): search today's published tracks
 * of the location, ordered by date then id. Live is the one containing now;
 * upcoming are the future ones limited by the event setting; next is the
 * first upcoming today or else the next one later. The status falls back from
 * live to gap (some upcoming) to finished (tracks today) to none, and the
 * location name is the event name when the location has no track today.
 */
export function getLocationDisplaySchedule(input: {
  readonly eventId: number;
  readonly eventName: string;
  readonly locationId: number;
  readonly locationName: string;
  readonly tracks: readonly LocationTrack[];
  readonly upcomingTrackCount: number;
  readonly timeData: EventTimeData;
}): LocationDisplaySchedule {
  const { now, todayStart, tomorrowStart } = input.timeData;
  const tracks = input.tracks
    .filter(
      (track) =>
        track.date !== null &&
        track.dateEnd !== null &&
        track.eventId === input.eventId &&
        track.isPublished &&
        track.locationId === input.locationId &&
        track.date >= todayStart,
    )
    .sort((a, b) => (a.date as Date).getTime() - (b.date as Date).getTime() || a.id - b.id);
  const tracksToday = tracks.filter((track) => (track.date as Date) < tomorrowStart);
  const liveTrack =
    tracksToday.find((track) => (track.date as Date) <= now && now < (track.dateEnd as Date)) ??
    null;
  const upcomingTracks = tracksToday
    .filter((track) => (track.date as Date) > now)
    .slice(0, input.upcomingTrackCount);
  const nextTrack = upcomingTracks[0] ?? tracks.find((track) => (track.date as Date) > now) ?? null;
  const liveStatus: LocationLiveStatus = liveTrack
    ? 'live'
    : upcomingTracks.length > 0
      ? 'gap'
      : tracksToday.length > 0
        ? 'finished'
        : 'none';
  return {
    liveTrack,
    liveStatus,
    locationName: tracks.length > 0 ? input.locationName : input.eventName,
    nextTrack,
    upcomingTracks,
  };
}

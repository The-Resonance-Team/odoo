// Pure ports of event.track calendar and iCal behavior.
// Source: odoo-old/addons/website_event_track/models/event_track.py
// (pinned 67611077d3ee):
//   _get_ics_file                            :638-660
//   _get_track_calendar_description          :713-720
//   _get_track_calendar_reminder_dates       :722-730
//   _get_track_calendar_reminder_times_warning :732-741
//   _get_track_calendar_urls                :743-766
// vobject's serialization is a library detail and stays a gap; the values it
// serializes are ported. Translations are not ported (English msgids).
import { escapeHtml, htmlToInnerContent, shorten } from './text';
import { urlEncode, urlJoin } from './urls';
import { zonedParts } from './time-zone';

export const GOOGLE_CALENDAR_URL = 'https://www.google.com/calendar/render?';

export interface ReminderDates {
  readonly dateBegin: Date;
  readonly dateEnd: Date;
}

/**
 * `_get_track_calendar_reminder_dates` (:722-730): the track dates, falling
 * back to the event dates when the track has none.
 */
export function getTrackCalendarReminderDates(input: {
  readonly date: Date | null;
  readonly dateEnd: Date | null;
  readonly eventDateBegin: Date;
  readonly eventDateEnd: Date;
}): ReminderDates {
  return {
    dateBegin: input.date ?? input.eventDateBegin,
    dateEnd: input.dateEnd ?? input.eventDateEnd,
  };
}

/**
 * `_get_track_calendar_reminder_times_warning` (:732-741): a warning when the
 * track has no start date and the reminder therefore shows the event times.
 */
export function getTrackCalendarReminderTimesWarning(date: Date | null): string {
  if (date) return '';
  return (
    '<strong><u>Note</u></strong>: The start and end times of the talk were not specified ' +
    'when you asked to add them to your calendar, therefore the times indicated in this ' +
    'reminder correspond to those of the event.'
  );
}

/**
 * `_get_track_calendar_description` (:713-720): a link to the track page, the
 * inner text of the description shortened to 1900 characters, and the times
 * warning. Odoo's Markup formatting escapes the str arguments; the warning is
 * itself Markup and is not escaped.
 */
export function getTrackCalendarDescription(input: {
  readonly baseUrl: string;
  readonly websiteUrl: string;
  readonly name: string;
  readonly description: string | null;
  readonly date: Date | null;
}): string {
  const shortDescription = shorten(htmlToInnerContent(input.description), 1900);
  const href = escapeHtml(urlJoin(input.baseUrl, input.websiteUrl));
  return (
    `<a href='${href}'>${escapeHtml(input.name)}</a>\n` +
    `${escapeHtml(shortDescription)}\n\n` +
    getTrackCalendarReminderTimesWarning(input.date)
  );
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** The `%Y%m%dT%H%M%S` wall-clock parameter in `timeZone`. */
export function formatCalendarParam(instant: Date, timeZone: string): string {
  const parts = zonedParts(instant, timeZone);
  return (
    `${parts.year}${pad(parts.month)}${pad(parts.day)}` +
    `T${pad(parts.hour)}${pad(parts.minute)}${pad(parts.second)}`
  );
}

export interface TrackCalendarUrlsInput {
  readonly eventName: string;
  readonly eventId: number;
  readonly trackId: number;
  readonly trackName: string;
  readonly date: Date | null;
  readonly dateEnd: Date | null;
  readonly eventDateBegin: Date;
  readonly eventDateEnd: Date;
  readonly dateTz: string;
  readonly contactAddressInline: string | null;
  readonly locationName: string | null;
  readonly baseUrl: string;
  readonly description: string;
}

export interface TrackCalendarUrls {
  readonly googleUrl: string;
  readonly iCalUrl: string;
}

/**
 * `_get_track_calendar_urls` (:743-766): the Google Calendar template link
 * with the event timezone and the reminder dates, and the iCal link of the
 * track. The location is the event address and the track location joined by
 * ', ', and only when one of them is set.
 */
export function getTrackCalendarUrls(input: TrackCalendarUrlsInput): TrackCalendarUrls {
  const reminder = getTrackCalendarReminderDates(input);
  const location =
    input.contactAddressInline || input.locationName
      ? [input.contactAddressInline || '', input.locationName || ''].join(', ')
      : '';
  const googleParams = {
    action: 'TEMPLATE',
    text: `${input.eventName}: ${input.trackName}`,
    dates: `${formatCalendarParam(reminder.dateBegin, input.dateTz)}/${formatCalendarParam(reminder.dateEnd, input.dateTz)}`,
    ctz: input.dateTz,
    details: input.description,
    location,
  };
  return {
    googleUrl: GOOGLE_CALENDAR_URL + urlEncode(googleParams),
    iCalUrl: `${input.baseUrl}/event/${input.eventId}/track/${input.trackId}/ics`,
  };
}

export interface IcsTrackValues {
  readonly created: Date;
  readonly dtstart: Date;
  readonly dtend: Date;
  /** The event timezone vobject renders the datetimes in. */
  readonly timeZone: string;
  readonly summary: string;
  readonly description: string;
  readonly location: string | null;
}

/**
 * `_get_ics_file` (:638-660) per track: the reminder dates rendered in the
 * event timezone, the track name and calendar description, and the location
 * when the event address or the track location is set. Serializing these
 * values with vobject (UID, folding, VCALENDAR wrapper) is a gap.
 */
export function getIcsTrackValues(input: {
  readonly now: Date;
  readonly name: string;
  readonly description: string;
  readonly date: Date | null;
  readonly dateEnd: Date | null;
  readonly eventDateBegin: Date;
  readonly eventDateEnd: Date;
  readonly dateTz: string;
  readonly contactAddressInline: string | null;
  readonly locationName: string | null;
}): IcsTrackValues {
  const reminder = getTrackCalendarReminderDates(input);
  return {
    created: input.now,
    dtstart: reminder.dateBegin,
    dtend: reminder.dateEnd,
    timeZone: input.dateTz,
    summary: input.name,
    description: input.description,
    location:
      input.contactAddressInline || input.locationName
        ? [input.contactAddressInline || '', input.locationName || ''].join(', ')
        : null,
  };
}

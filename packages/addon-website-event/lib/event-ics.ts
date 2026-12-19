// Pure ports of the event Google/iCal resource URLs and iCal description.
// Source: odoo-old/addons/website_event/models/event_event.py (pinned
// 67611077d3ee)
//   _get_event_resource_urls :491-515
//   _get_ics_description     :517-528
// The iCal file itself (vobject serialization) and the HTTP route stay in the
// caller.

import { wallClockInTimeZone } from './time-zone';
import { urlEncode } from './urls';

export const GOOGLE_CALENDAR_URL = 'https://www.google.com/calendar/render?';

/** Python strftime('%Y%m%dT%H%M%S') of the wall clock. */
function formatIcsDate(instant: Date, timeZone: string): string {
  const wall = wallClockInTimeZone(instant, timeZone);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    String(wall.getUTCFullYear()) +
    pad(wall.getUTCMonth() + 1) +
    pad(wall.getUTCDate()) +
    'T' +
    pad(wall.getUTCHours()) +
    pad(wall.getUTCMinutes()) +
    pad(wall.getUTCSeconds())
  );
}

/**
 * textwrap.shorten(text, width) with the default placeholder: whitespace
 * collapsed, then as many whole words as fit before ' [...]'. Odoo's
 * TextWrapper breaks an over-long first word; the port keeps the placeholder
 * only, recorded in the ledger.
 */
export function shorten(text: string, width: number, placeholder = ' [...]'): string {
  const collapsed = text.trim().split(/\s+/).filter(Boolean).join(' ');
  if (collapsed.length <= width) return collapsed;
  if (width < placeholder.length) return collapsed.slice(0, width);
  const space = width - placeholder.length;
  let used = 0;
  let end = 0;
  for (const word of collapsed.split(' ')) {
    const addition = (used > 0 ? 1 : 0) + word.length;
    if (used + addition > space) break;
    used += addition;
    end = used;
  }
  return collapsed.slice(0, end) + placeholder;
}

export interface EventResourceSlot {
  readonly id: bigint;
  readonly startDatetime: Date;
  readonly endDatetime: Date;
}

export interface EventResourceInput {
  readonly id: bigint;
  readonly name: string;
  readonly dateBegin: Date;
  readonly dateEnd: Date;
  readonly dateTz: string;
  /** `_get_ics_description()`. */
  readonly details: string;
  readonly contactAddressInline?: string | null;
  readonly slot?: EventResourceSlot | null;
}

export interface EventResourceUrls {
  readonly googleUrl: string;
  readonly iCalUrl: string;
}

/**
 * `_get_event_resource_urls` (:491-515): the Google Calendar template URL and
 * the event iCal route, both dated in the event timezone and using the slot
 * dates when a slot is given.
 */
export function getEventResourceUrls(input: EventResourceInput): EventResourceUrls {
  const start = input.slot ? input.slot.startDatetime : input.dateBegin;
  const end = input.slot ? input.slot.endDatetime : input.dateEnd;
  const params: Record<string, string | number> = {
    action: 'TEMPLATE',
    text: input.name,
    dates: formatIcsDate(start, input.dateTz) + '/' + formatIcsDate(end, input.dateTz),
    ctz: input.dateTz,
    details: input.details,
  };
  // Odoo adds the location whenever the event has an address, even an empty one.
  if (input.contactAddressInline !== null && input.contactAddressInline !== undefined) {
    params.location = input.contactAddressInline;
  }
  let iCalUrl = '/event/' + input.id + '/ics';
  if (input.slot) {
    iCalUrl += '?' + urlEncode({ slot_id: String(input.slot.id) });
  }
  return { googleUrl: GOOGLE_CALENDAR_URL + urlEncode(params), iCalUrl };
}

export interface IcsDescriptionInput {
  readonly eventShareUrl: string | null;
  readonly name: string;
  readonly subtitle: string | null;
}

/**
 * `_get_ics_description` (:517-528): the event link line when there is a share
 * URL, then the subtitle shortened to 1900 characters. The result is plain
 * text, deliberately not markup.
 */
export function getIcsDescription(input: IcsDescriptionInput): string {
  let description = '';
  if (input.eventShareUrl) {
    description = '<a href="' + input.eventShareUrl + '">' + input.name + '</a>\n';
  }
  if (input.subtitle) {
    description += shorten(input.subtitle, 1900);
  }
  return description;
}

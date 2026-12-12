// Pure ports of event.event constraints and onchanges.
// Source: odoo-old/addons/event/models/event_event.py (pinned 67611077d3ee)
//   _check_slots_dates      :576-598
//   _check_closing_date     :600-604
//   _check_event_url        :606-611
//   _onchange_event_url     :613-619
// The ORM raises the ValidationError; these functions return its message.

export interface SlotDates {
  readonly startDatetime: Date;
  readonly endDatetime: Date;
}

export interface SlotsDatesInput {
  readonly isMultiSlots: boolean;
  readonly name: string;
  readonly dateBegin: Date;
  readonly dateEnd: Date;
  readonly slots: readonly SlotDates[];
}

/**
 * `_check_slots_dates` (event_event.py:576-598): every slot must sit inside
 * the event range. Odoo checks a recordset and joins the names; one event is
 * handled here. Returns the ValidationError message or null.
 */
export function checkSlotsDates(input: SlotsDatesInput): string | null {
  if (!input.isMultiSlots || input.slots.length === 0) {
    return null;
  }
  const minStart = new Date(Math.min(...input.slots.map((slot) => slot.startDatetime.getTime())));
  const maxEnd = new Date(Math.max(...input.slots.map((slot) => slot.endDatetime.getTime())));
  const inside =
    input.dateBegin <= minStart &&
    minStart <= input.dateEnd &&
    input.dateBegin <= maxEnd &&
    maxEnd <= input.dateEnd;
  if (inside) {
    return null;
  }
  return `These events cannot have slots scheduled outside of their time range:\n- ${input.name}`;
}

export interface ClosingDateInput {
  readonly dateBegin: Date;
  readonly dateEnd: Date;
}

/** `_check_closing_date` (event_event.py:600-604): the end cannot precede the start. */
export function checkClosingDate(input: ClosingDateInput): string | null {
  if (input.dateEnd < input.dateBegin) {
    return 'The closing date cannot be earlier than the beginning date.';
  }
  return null;
}

export interface EventUrlInput {
  readonly eventUrl: string | null;
}

interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
}

/**
 * The scheme and netloc parts of Python's `urllib.parse.urlparse`: the scheme
 * is the prefix before ':' when it is a valid scheme, and the netloc is the
 * authority after '//' up to the next '/', '?' or '#'. Unlike the WHATWG `URL`
 * parser it neither validates the host nor treats a special scheme without
 * '//' as an authority, so 'http:example.com' has an empty netloc while
 * 'https://exa mple.com' keeps its netloc.
 */
function splitUrl(value: string): SplitUrl {
  const colon = value.indexOf(':');
  let scheme = '';
  let rest = value;
  if (colon > 0 && /^[a-zA-Z][a-zA-Z0-9+.-]*$/.test(value.slice(0, colon))) {
    scheme = value.slice(0, colon).toLowerCase();
    rest = value.slice(colon + 1);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    const end = rest.slice(2).search(/[/?#]/);
    netloc = end === -1 ? rest.slice(2) : rest.slice(2, 2 + end);
  }
  return { scheme, netloc };
}

/**
 * `_check_event_url` (event_event.py:606-611): a set URL needs a scheme and
 * a netloc, like Python's urlparse scheme and netloc.
 */
export function checkEventUrl(input: EventUrlInput): string | null {
  if (!input.eventUrl) {
    return null;
  }
  const url = splitUrl(input.eventUrl);
  if (!url.scheme || !url.netloc) {
    return 'Please enter a valid event URL.';
  }
  return null;
}

/**
 * `_onchange_event_url` (event_event.py:613-619): a URL whose scheme is not
 * http or https is prefixed with https://.
 */
export function onchangeEventUrl(input: EventUrlInput): string | null {
  if (!input.eventUrl) {
    return input.eventUrl;
  }
  const { scheme } = splitUrl(input.eventUrl);
  if (scheme !== 'http' && scheme !== 'https') {
    return `https://${input.eventUrl}`;
  }
  return input.eventUrl;
}

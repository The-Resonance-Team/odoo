// Pure ports of the MicrosoftEvent value semantics.
// Source: odoo-old/addons/microsoft_calendar/utils/microsoft_event.py (pinned
// 67611077d3ee). Database lookups (match_with_odoo_events, owner user search,
// odoo_id) stay in the caller; docs/diff/microsoft-calendar.md maps every method.

/** One Microsoft Graph calendar event resource. */
export type MicrosoftEventData = Readonly<Record<string, unknown>>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asBoolean(value: unknown): boolean {
  return value === true;
}

/** The Microsoft calendar-specific event id. */
export function getMicrosoftEventId(event: MicrosoftEventData): string {
  return asString(event.id) ?? '';
}

/** The iCalUId is unique across all Outlook calendars containing the event. */
export function getMicrosoftEventIcalUid(event: MicrosoftEventData): string | null {
  return asString(event.iCalUId);
}

/** ids: tuple of calendar-specific ids. */
export function getMicrosoftIds(events: readonly MicrosoftEventData[]): string[] {
  return events.map(getMicrosoftEventId);
}

/** uids: tuple of iCalUIds. */
export function getMicrosoftUids(events: readonly MicrosoftEventData[]): string[] {
  return events.map((event) => asString(event.iCalUId) ?? '');
}

/** is_recurrence(): a series master event. */
export function isRecurrence(event: MicrosoftEventData): boolean {
  return event.type === 'seriesMaster';
}

/** is_recurrent(): an instance of a series or the series itself. */
export function isRecurrent(event: MicrosoftEventData): boolean {
  return Boolean(asString(event.seriesMasterId)) || isRecurrence(event);
}

/** is_recurrent_not_master(): an occurrence/exception belonging to a series. */
export function isRecurrentNotMaster(event: MicrosoftEventData): boolean {
  return Boolean(asString(event.seriesMasterId));
}

/**
 * is_removed(): Graph delta can flag a removed item via @removed.reason == 'deleted'.
 * Odoo accesses the attribute dynamically and checks the reason.
 */
export function isRemoved(event: MicrosoftEventData): boolean {
  const removed = asRecord(event['@removed']);
  return removed?.reason === 'deleted';
}

/** is_cancelled(): cancelled flag or removed/deleted delta marker. */
export function isCancelled(event: MicrosoftEventData): boolean {
  return asBoolean(event.isCancelled) || isRemoved(event);
}

/** is_recurrence_outlier(): an exception (modified occurrence) of a series. */
export function isRecurrenceOutlier(event: MicrosoftEventData): boolean {
  return event.type === 'exception';
}

/** cancelled(): keep only cancelled/removed events, order preserved. */
export function filterCancelledEvents<T extends MicrosoftEventData>(events: readonly T[]): T[] {
  return events.filter((event) => isCancelled(event));
}

export type MicrosoftEndType = 'end_date' | 'forever' | 'count';
export type MicrosoftRruleType = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type MicrosoftMonthBy = 'date' | 'day';
export type MicrosoftByDay = '1' | '2' | '3' | '4' | '-1';

export interface MicrosoftRecurrenceValues {
  readonly rrule_type: string;
  readonly end_type: MicrosoftEndType | false;
  readonly interval: number;
  readonly count: number | null;
  readonly day: number | null;
  readonly byday: MicrosoftByDay | false;
  readonly until: string | false;
  readonly month_by?: MicrosoftMonthBy;
  readonly weekday?: string;
  readonly mon: boolean;
  readonly tue: boolean;
  readonly wed: boolean;
  readonly thu: boolean;
  readonly fri: boolean;
  readonly sat: boolean;
  readonly sun: boolean;
}

const END_TYPE_DICT: Readonly<Record<string, MicrosoftEndType>> = {
  endDate: 'end_date',
  noEnd: 'forever',
  numbered: 'count',
};

const TYPE_DICT: Readonly<Record<string, MicrosoftRruleType>> = {
  absoluteMonthly: 'monthly',
  relativeMonthly: 'monthly',
  absoluteYearly: 'yearly',
  relativeYearly: 'yearly',
};

const INDEX_DICT: Readonly<Record<string, MicrosoftByDay>> = {
  first: '1',
  second: '2',
  third: '3',
  fourth: '4',
  last: '-1',
};

const MONTH_BY_DICT: Readonly<Record<string, MicrosoftMonthBy>> = {
  absoluteMonthly: 'date',
  relativeMonthly: 'day',
  absoluteYearly: 'date',
  relativeYearly: 'day',
};

const WEEK_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

/**
 * get_recurrence(): convert a Microsoft Graph recurrence object to Odoo
 * calendar.recurrence values. Returns an empty object when the event has no
 * recurrence payload (Odoo returns {}).
 */
export function getRecurrence(event: MicrosoftEventData): Partial<MicrosoftRecurrenceValues> {
  const recurrence = asRecord(event.recurrence);
  if (!recurrence) {
    return {};
  }
  const pattern = asRecord(recurrence.pattern) ?? {};
  const range = asRecord(recurrence.range) ?? {};

  const patternType = asString(pattern.type) ?? '';
  const rangeType = asString(range.type) ?? '';
  const rruleType = TYPE_DICT[patternType] ?? patternType;
  const interval =
    typeof pattern.interval === 'number' ? pattern.interval : Number(pattern.interval ?? 1);
  const index = asString(pattern.index) ?? '';
  const endType = END_TYPE_DICT[rangeType] ?? false;

  const result: {
    -readonly [K in keyof MicrosoftRecurrenceValues]: MicrosoftRecurrenceValues[K];
  } & Record<string, unknown> = {
    rrule_type: rruleType,
    end_type: endType,
    interval,
    count: typeof range.numberOfOccurrences === 'number' ? range.numberOfOccurrences : null,
    day: typeof pattern.dayOfMonth === 'number' ? pattern.dayOfMonth : null,
    byday: INDEX_DICT[index] ?? false,
    until: rangeType === 'endDate' ? (asString(range.endDate) ?? false) : false,
    mon: false,
    tue: false,
    wed: false,
    thu: false,
    fri: false,
    sat: false,
    sun: false,
  };

  const monthBy = MONTH_BY_DICT[patternType];
  if (monthBy) {
    result.month_by = monthBy;
  }

  const daysOfWeek = Array.isArray(pattern.daysOfWeek) ? pattern.daysOfWeek : [];
  const weekDays = daysOfWeek
    .filter((day): day is string => typeof day === 'string')
    .map((day) => day.slice(0, 3).toLowerCase());
  for (const day of WEEK_DAYS) {
    (result as Record<string, unknown>)[day] = weekDays.includes(day);
  }
  if (weekDays.length > 0) {
    result.weekday = weekDays[0]!.toUpperCase();
  }

  return result;
}

export interface MicrosoftEventOwnerInput {
  readonly isOrganizer: boolean;
  readonly organizerEmailNormalized: string | null;
  /** The single res.users id found by normalized email, if any. */
  readonly userIdByEmail: number | null;
  readonly currentUserId: number;
}

/**
 * owner_id(env): organizer is the current Odoo user when isOrganizer is true.
 * Otherwise resolve by organizer email (normalized) to a user id, or false/null
 * when not resolvable. The user search is the caller's responsibility.
 */
export function resolveOwnerId(input: MicrosoftEventOwnerInput): number | null {
  if (input.isOrganizer) {
    return input.currentUserId;
  }
  if (!input.organizerEmailNormalized) {
    return null;
  }
  return input.userIdByEmail;
}

/** Organizer email normalized from the Graph organizer payload. */
export function getOrganizerEmailNormalized(event: MicrosoftEventData): string | null {
  const organizer = asRecord(event.organizer);
  const emailAddress = asRecord(organizer?.emailAddress);
  const address = asString(emailAddress?.address);
  if (!address) {
    return null;
  }
  // Odoo uses email_normalize; the caller should normalize. We return the raw
  // trimmed/lowercased value as a safe pure fallback only when caller didn't.
  return address.trim().toLowerCase() || null;
}

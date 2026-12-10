// Pure ports of the resource.resource defaults, create decisions and onchanges.
// Source: odoo-old/addons/resource/models/resource_resource.py
// (pinned 67611077d3ee)
//   default_get          :23-29
//   calendar_id          :52-54
//   tz                   :62-64
//   create               :77-87
//   _onchange_company_id :100-107
//   _onchange_user_id    :109-112
// Recordsets and DML stay in the caller.

export interface ResourceDefaultGetValues {
  /** `calendar_id` already in the default values. */
  readonly calendarId: bigint | null;
  /** `company_id` in the default values. */
  readonly companyId: bigint | null;
  /** `company_id.resource_calendar_id`. */
  readonly companyCalendarId: bigint | null;
}

/**
 * `default_get` (resource_resource.py:23-29): without a calendar, a company
 * default fills it from that company's working time. The `calendar_id` field
 * default (resource_resource.py:52-54) is the current company calendar.
 */
export function computeResourceDefaultGetCalendar(values: ResourceDefaultGetValues): bigint | null {
  if (values.calendarId !== null) {
    return values.calendarId;
  }
  if (values.companyId !== null) {
    return values.companyCalendarId;
  }
  return null;
}

/**
 * `tz` default (resource_resource.py:62-64): the context timezone, else the
 * user's, else UTC. Python truthiness: an empty string falls through.
 */
export function computeResourceTzDefault(
  contextTz: string | null | undefined,
  userTz: string | null | undefined,
): string {
  return contextTz || userTz || 'UTC';
}

export interface ResourceCreateValues {
  readonly companyId?: bigint | null;
  readonly calendarId?: bigint | null;
  readonly tz?: string | null;
  readonly userId?: bigint | null;
}

export interface ResourceCreateDefaults {
  /** `companyId`'s `resource_calendar_id`. */
  readonly companyCalendarId: bigint | null;
  /** `userId`'s `tz`. */
  readonly userTz: string | null;
  /** `companyId`'s `tz`. */
  readonly companyTz: string | null;
}

/**
 * `create` (resource_resource.py:77-87): a company without an explicit
 * `calendar_id` key gets the company calendar (a present key, even false,
 * suppresses the fallback); a falsy `tz` gets the user's timezone, else the
 * company's. Returns a normalized copy.
 */
export function computeResourceCreateValues(
  values: ResourceCreateValues,
  defaults: ResourceCreateDefaults,
): ResourceCreateValues {
  const result: {
    companyId?: bigint | null;
    calendarId?: bigint | null;
    tz?: string | null;
    userId?: bigint | null;
  } = { ...values };
  if (values.companyId && values.calendarId === undefined) {
    result.calendarId = defaults.companyCalendarId;
  }
  if (!values.tz) {
    const tz = defaults.userTz || defaults.companyTz;
    if (tz) {
      result.tz = tz;
    }
  }
  return result;
}

export interface CompanyOnchangeValues {
  readonly companyId: bigint | null;
  /** The current `calendar_id`, kept when there is no company. */
  readonly currentCalendarId: bigint | null;
  /** Context `default_calendar_id`. */
  readonly defaultCalendarId: bigint | null;
  /** `company_id.resource_calendar_id`. */
  readonly companyCalendarId: bigint | null;
}

/**
 * `_onchange_company_id` (resource_resource.py:100-107): with a company, the
 * context default calendar wins, else the company's working time; without a
 * company the calendar is left unchanged.
 */
export function computeCompanyOnchangeCalendar(values: CompanyOnchangeValues): bigint | null {
  if (!values.companyId) {
    return values.currentCalendarId;
  }
  return values.defaultCalendarId || values.companyCalendarId;
}

export interface UserOnchangeValues {
  readonly userId: bigint | null;
  readonly userTz: string | null;
  readonly currentTz: string | null;
}

/**
 * `_onchange_user_id` (resource_resource.py:109-112): a set user gives its
 * timezone (possibly unset); no user leaves the current one.
 */
export function computeUserOnchangeTz(values: UserOnchangeValues): string | null {
  return values.userId ? values.userTz : values.currentTz;
}

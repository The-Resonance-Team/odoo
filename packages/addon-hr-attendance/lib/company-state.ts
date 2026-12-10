// Pure ports of the hr_attendance company state.
// Source: odoo-old/addons/hr_attendance/models/res_company.py (pinned
// 67611077d3ee)
//   _compute_attendance_kiosk_url        :71-74
//   _compute_attendance_work_entry_type_id :76-93
//   _check_hr_presence_control          :110-124
// The ORM (base URL, searches, writes) stays in the caller.

/**
 * `odoo.tools.misc.url_join`: join a base URL and a suffix with exactly one
 * slash, keeping the scheme of the base.
 */
export function urlJoin(base: string, suffix: string): string {
  if (!suffix) {
    return base;
  }
  if (!base) {
    return suffix;
  }
  if (base.endsWith('/') && suffix.startsWith('/')) {
    return base + suffix.slice(1);
  }
  if (!base.endsWith('/') && !suffix.startsWith('/')) {
    return base + '/' + suffix;
  }
  return base + suffix;
}

/**
 * `_compute_attendance_kiosk_url` (:71-74): the kiosk URL from the company base
 * URL and its kiosk key.
 */
export function computeAttendanceKioskUrl(values: {
  readonly baseUrl: string;
  readonly kioskKey: string;
}): string {
  return urlJoin(values.baseUrl, '/hr_attendance/' + values.kioskKey);
}

/** One work entry type as the company compute selects it. */
export interface WorkEntryTypeCandidate {
  readonly id: number;
  readonly countryCode: string | null;
}

export interface AttendanceWorkEntryTypeValues {
  /** `self.mapped('country_id.code')` over the company recordset. */
  readonly countryCodes: readonly (string | null)[];
  /** The company's country code. */
  readonly companyCountryCode: string | null;
  /** The stored `attendance_work_entry_type_id`. */
  readonly currentTypeId: number | null;
  /** `hr_work_entry.generic_work_entry_type_attendance`. */
  readonly fallbackTypeId: number | null;
  /** Work entry types already filtered on count_as=working_time and code=002.00. */
  readonly candidates: readonly WorkEntryTypeCandidate[];
}

/**
 * `_compute_attendance_work_entry_type_id` (:76-93): prefer the country's
 * attendance type, keep a manually chosen one, fall back to the generic type.
 */
export function computeAttendanceWorkEntryTypeId(
  values: AttendanceWorkEntryTypeValues,
): number | null {
  const typeByCountry = new Map<string, number>();
  for (const candidate of values.candidates) {
    if (candidate.countryCode !== null && values.countryCodes.includes(candidate.countryCode)) {
      typeByCountry.set(candidate.countryCode, candidate.id);
    }
  }
  const countrySpecific =
    values.companyCountryCode !== null
      ? (typeByCountry.get(values.companyCountryCode) ?? null)
      : null;
  if (
    values.currentTypeId !== null &&
    (countrySpecific === null || values.currentTypeId !== values.fallbackTypeId)
  ) {
    return values.currentTypeId;
  }
  return countrySpecific ?? values.fallbackTypeId;
}

export interface PresenceControlValues {
  /** `at_install` of the hook. */
  readonly atInstall: boolean;
  readonly presenceControlLogin: boolean;
  readonly presenceControlAttendance: boolean;
}

export interface PresenceControlResult {
  readonly presenceControlLogin: boolean;
  readonly presenceControlAttendance: boolean;
}

/**
 * `_check_hr_presence_control` (:110-124): at install, login control implies
 * attendance control; at uninstall, attendance control falls back to login.
 */
export function computePresenceControl(values: PresenceControlValues): PresenceControlResult {
  let presenceControlLogin = values.presenceControlLogin;
  let presenceControlAttendance = values.presenceControlAttendance;
  if (values.atInstall && presenceControlLogin) {
    presenceControlAttendance = true;
  }
  if (!values.atInstall && presenceControlAttendance) {
    presenceControlLogin = true;
    presenceControlAttendance = false;
  }
  return { presenceControlLogin, presenceControlAttendance };
}

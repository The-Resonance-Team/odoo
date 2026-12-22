// Plain record factories shared by the addon-l10n-fr-hr-holidays tests.
import type { FrenchAttendance } from '../index';

/** One resource.calendar.attendance line with the fields the ports read. */
export function attendance(overrides: Partial<FrenchAttendance> = {}): FrenchAttendance {
  return { hourFrom: 8, hourTo: 12, ...overrides };
}

/**
 * Morning and afternoon lines for each weekday, like the Odoo tests'
 * 8-12 / 13-17 calendars.
 */
export function weekAttendances(
  days: readonly number[],
  hourFrom = 8,
  hourTo = 17,
): FrenchAttendance[] {
  const lines: FrenchAttendance[] = [];
  for (const day of days) {
    lines.push(
      attendance({
        dayofweek: String(day),
        hourFrom,
        hourTo: hourFrom + 4,
        dayPeriod: 'morning',
      }),
    );
    lines.push(
      attendance({
        dayofweek: String(day),
        hourFrom: hourFrom + 5,
        hourTo,
        dayPeriod: 'afternoon',
      }),
    );
  }
  return lines;
}

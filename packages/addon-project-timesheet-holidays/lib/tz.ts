// Timezone helpers of the holiday timesheet ports.
// Source: Python's zoneinfo datetime semantics as used by
// odoo-old/addons/project_timesheet_holidays/models/hr_leave.py
// (_generate_timesheets :44-62).
// The addon-hr-holidays wall-clock helpers are private to that package (not an
// entry point), so this package keeps the two conversions it needs, through
// Intl: no timezone database is bundled.

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The calendar day ('YYYY-MM-DD') of `instant` in `timeZone`. */
export function calendarDayAt(instant: Date, timeZone: string): string {
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return `${String(values.year ?? 0).padStart(4, '0')}-${String(values.month ?? 0).padStart(2, '0')}-${String(values.day ?? 0).padStart(2, '0')}`;
}

// Pure Date-header handling for the Microsoft request port.
// Source: Odoo 20 microsoft_account/models/microsoft_service.py:155, :172-175
// (pinned odoo-old 67611077d3ee).

const HTTP_DATE_PATTERN =
  /^(?:mon|tue|wed|thu|fri|sat|sun), (\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec) (\d{4}) (\d{1,2}):(\d{1,2}):(\d{1,2}) (?:gmt|utc)$/i;

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/**
 * `datetime.strptime(header, "%a, %d %b %Y %H:%M:%S %Z")` (:173): null when
 * the header does not match. Names are case-insensitive like CPython; the
 * timezone is limited to the GMT/UTC names the Date header uses.
 */
export function parseMicrosoftDateHeader(header: string | null | undefined): Date | null {
  if (!header) return null;
  const match = HTTP_DATE_PATTERN.exec(header);
  if (!match) return null;
  const [, day, monthName, year, hour, minute, second] = match;
  const month = MONTHS.findIndex((name) => name.toLowerCase() === monthName.toLowerCase());
  const date = new Date(
    Date.UTC(Number(year), month, Number(day), Number(hour), Number(minute), Number(second)),
  );
  const valid =
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === month &&
    date.getUTCDate() === Number(day) &&
    date.getUTCHours() === Number(hour) &&
    date.getUTCMinutes() === Number(minute) &&
    date.getUTCSeconds() === Number(second);
  return valid ? date : null;
}

/**
 * `ask_time` (:155, :172-175): the parsed Date header, or the current time
 * when there is no valid header.
 */
export function computeAskTime(header: string | null | undefined, now: Date): Date {
  return parseMicrosoftDateHeader(header) ?? now;
}

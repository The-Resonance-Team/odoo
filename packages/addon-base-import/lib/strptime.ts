// A port of the Python `datetime.strptime` subset the import uses.

import {
  daysInMonth,
  MONTHS_ABBR,
  MONTHS_FULL,
  WEEKDAYS_ABBR,
  WEEKDAYS_FULL,
  type DateTimeParts,
} from './date-parts';

/** A parsing failure, the equivalent of the ValueError raised by strptime. */
export class StrptimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StrptimeError';
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Python's TimeRE patterns for the supported directives (CPython _strptime.py). */
const STRPTIME_DIRECTIVES: Record<string, string> = {
  Y: '(?<Y>\\d{4})',
  y: '(?<y>\\d\\d)',
  m: '(?<m>1[0-2]|0[1-9]|[1-9])',
  d: '(?<d>3[0-1]|[1-2]\\d|0[1-9]|[1-9]| [1-9])',
  H: '(?<H>2[0-3]|[0-1]\\d|\\d)',
  I: '(?<I>1[0-2]|0[1-9]|[1-9])',
  M: '(?<M>[0-5]\\d|\\d)',
  S: '(?<S>6[0-1]|[0-5]\\d|\\d)',
  f: '(?<f>[0-9]{1,6})',
  p: '(?<p>am|pm)',
  j: '(?<j>36[0-6]|3[0-5]\\d|[1-2]\\d\\d|0[1-9]\\d|00[1-9]|[1-9]\\d|0[1-9]|[1-9])',
  b: `(?<b>${MONTHS_ABBR.join('|')})`,
  B: `(?<B>${MONTHS_FULL.join('|')})`,
  a: `(?<a>${WEEKDAYS_ABBR.join('|')})`,
  A: `(?<A>${WEEKDAYS_FULL.join('|')})`,
  '%': '%',
};

/**
 * Parses `value` with a Python strptime `format`.
 *
 * Supported directives: %Y %y %m %d %H %I %M %S %f %p %j %b %B %a %A %%.
 * Locale names are English. Unsupported directives throw, like a Python
 * `ValueError` from strptime.
 */
export function strptime(value: string, format: string): DateTimeParts {
  let source = '';
  for (let index = 0; index < format.length; index += 1) {
    const char = format[index];
    if (char === '%') {
      const directive = format[index + 1];
      const pattern = STRPTIME_DIRECTIVES[directive];
      if (!pattern) throw new StrptimeError(`unsupported strptime directive %${directive ?? ''}`);
      source += pattern;
      index += 1;
    } else if (/\s/.test(char)) {
      while (index + 1 < format.length && /\s/.test(format[index + 1])) index += 1;
      source += '\\s+';
    } else {
      source += escapeRegExp(char);
    }
  }
  const match = new RegExp(`^${source}$`, 'iu').exec(value);
  if (!match) {
    throw new StrptimeError(`time data '${value}' does not match format '${format}'`);
  }
  const groups = (match.groups ?? {}) as Record<string, string>;
  let year = 1900;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let microsecond = 0;
  let ampm = '';
  if (groups.Y !== undefined) year = Number(groups.Y);
  if (groups.y !== undefined) {
    const short = Number(groups.y);
    year = short <= 68 ? 2000 + short : 1900 + short;
  }
  if (groups.m !== undefined) month = Number(groups.m);
  if (groups.B !== undefined) month = MONTHS_FULL.indexOf(groups.B.toLowerCase()) + 1;
  if (groups.b !== undefined) month = MONTHS_ABBR.indexOf(groups.b.toLowerCase()) + 1;
  if (groups.d !== undefined) day = Number(groups.d);
  if (groups.j !== undefined) {
    let remaining = Number(groups.j) - 1;
    for (let candidate = 1; candidate <= 12; candidate += 1) {
      const days = daysInMonth(year, candidate);
      if (remaining >= days) remaining -= days;
      else {
        month = candidate;
        day = remaining + 1;
        break;
      }
    }
  }
  if (groups.H !== undefined) hour = Number(groups.H);
  if (groups.I !== undefined) {
    hour = Number(groups.I);
    if (hour === 12) hour = 0;
    ampm = groups.p ?? '';
  }
  if (groups.M !== undefined) minute = Number(groups.M);
  if (groups.S !== undefined) second = Number(groups.S);
  if (groups.f !== undefined) microsecond = Number((groups.f + '000000').slice(0, 6));
  if (ampm) {
    if (ampm.toLowerCase() === 'am') {
      if (hour === 12) hour = 0;
    } else if (hour !== 12) {
      hour += 12;
    }
  }
  if (year < 1 || year > 9999) throw new StrptimeError(`year ${year} is out of range`);
  if (day < 1 || day > daysInMonth(year, month)) {
    throw new StrptimeError('day is out of range for month');
  }
  return { year, month, day, hour, minute, second, microsecond };
}

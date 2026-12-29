// Pure date/time parsing helpers used by the QWeb field converters.
// Source: odoo-old/addons/html_editor/models/ir_qweb_fields.py:211-280
// (commit 67611077d3ee), which relies on Python strptime and ZoneInfo.

export interface ParsedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const DIRECTIVES: Record<string, string> = {
  d: '(\\d{2})',
  m: '(\\d{2})',
  Y: '(\\d{4})',
  y: '(\\d{2})',
  H: '(\\d{2})',
  M: '(\\d{2})',
  S: '(\\d{2})',
};

function pad(value: number, size = 2): string {
  return String(value).padStart(size, '0');
}

/** Parse text with a strptime-like format (%d %m %Y %y %H %M %S). */
export function parseDateWithFormat(text: string, format: string): ParsedDateParts {
  const order: string[] = [];
  let pattern = '^';
  for (let index = 0; index < format.length; index += 1) {
    const char = format[index];
    if (char !== '%') {
      pattern += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      continue;
    }
    index += 1;
    const directive = format[index];
    if (!directive || !(directive in DIRECTIVES)) {
      throw new Error(`Unsupported date directive %${directive}`);
    }
    order.push(directive);
    pattern += DIRECTIVES[directive];
  }
  pattern += '$';
  const match = new RegExp(pattern).exec(text);
  if (!match) {
    throw new Error(`The value "${text}" does not match the format "${format}"`);
  }
  const parts: ParsedDateParts = { year: 1900, month: 1, day: 1, hour: 0, minute: 0, second: 0 };
  order.forEach((directive, index) => {
    const value = Number(match[index + 1]);
    if (directive === 'Y') parts.year = value;
    else if (directive === 'y') parts.year = value >= 69 ? 1900 + value : 2000 + value;
    else if (directive === 'm') parts.month = value;
    else if (directive === 'd') parts.day = value;
    else if (directive === 'H') parts.hour = value;
    else if (directive === 'M') parts.minute = value;
    else if (directive === 'S') parts.second = value;
  });
  return parts;
}

export function formatIsoDate(parts: ParsedDateParts): string {
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function formatIsoDatetime(parts: ParsedDateParts): string {
  return `${formatIsoDate(parts)} ${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
}

function timeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const fields: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      fields[part.type] = part.value;
    }
  }
  const hour = Number(fields.hour) === 24 ? 0 : Number(fields.hour);
  const asUtc = Date.UTC(
    Number(fields.year),
    Number(fields.month) - 1,
    Number(fields.day),
    hour,
    Number(fields.minute),
    Number(fields.second),
  );
  return (asUtc - date.getTime()) / 60000;
}

/** Convert naive local parts in an IANA time zone to UTC parts. */
export function datetimeToUtc(parts: ParsedDateParts, timeZone: string): ParsedDateParts {
  const naive = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  let guess = naive;
  // Two passes settle the offset across a DST boundary.
  for (let pass = 0; pass < 2; pass += 1) {
    guess = naive - timeZoneOffsetMinutes(new Date(guess), timeZone) * 60000;
  }
  const utc = new Date(guess);
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
    hour: utc.getUTCHours(),
    minute: utc.getUTCMinutes(),
    second: utc.getUTCSeconds(),
  };
}

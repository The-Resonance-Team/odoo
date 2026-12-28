// Pure ports of Odoo 20 spreadsheet/utils/formatting.py

const TIME_TABLE: Record<string, string> = { '%H': 'hh', '%I': 'hh', '%M': 'mm', '%S': 'ss' };
const DATE_TABLE: Record<string, string> = {
  '%Y': 'yyyy',
  '%y': 'yy',
  '%m': 'mm',
  '%b': 'mmm',
  '%B': 'mmmm',
  '%d': 'dd',
  '%a': 'ddd',
  '%A': 'dddd',
};

export function strftimeFormatToSpreadsheetTimeFormat(strfFormat: string): string {
  let twelveHour = false;
  const parts: string[] = [];
  for (const m of strfFormat.matchAll(/(%.)/g)) {
    const symbol = m[1];
    const mapped = TIME_TABLE[symbol];
    if (mapped) parts.push(mapped);
    if (symbol === '%I' || symbol === '%p') twelveHour = true;
  }
  const sep = strfFormat.match(/(:| )/)?.[1] ?? ':';
  return parts.join(sep) + (twelveHour ? ' a' : '');
}

export function strftimeFormatToSpreadsheetDateFormat(strfFormat: string): string {
  const parts: string[] = [];
  for (const m of strfFormat.matchAll(/(%.)/g)) {
    const mapped = DATE_TABLE[m[1]];
    if (mapped) parts.push(mapped);
  }
  const sep = strfFormat.match(/(\/|-| )/)?.[1] ?? '/';
  return parts.join(sep);
}

const INITIAL_1900_DAY_MS = Date.UTC(1899, 11, 30, 0, 0, 0);
const SECONDS_PER_DAY = 24 * 60 * 60;

export function dateToSpreadsheetDateNumber(d: {
  year: number;
  month: number;
  day: number;
}): number {
  const dt = Date.UTC(d.year, d.month - 1, d.day, 0, 0, 0);
  return (dt - INITIAL_1900_DAY_MS) / (SECONDS_PER_DAY * 1000);
}

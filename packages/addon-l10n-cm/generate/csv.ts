/**
 * Minimal RFC 4180 reader for Odoo's template CSV exports.
 *
 * Handles quoted fields, embedded commas and newlines, and doubled quotes.
 * It is a generator helper only: the package runtime reads the generated JSON.
 */

/** One CSV row keyed by the header names. */
export type CsvRecord = Readonly<Record<string, string>>;

/** Parse a CSV document into raw rows (empty trailing lines dropped). */
export function parseCsv(text: string): readonly (readonly string[])[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((line) => line.some((value) => value !== ''));
}

/** Parse a CSV document with a header line into records. */
export function csvRecords(text: string): readonly CsvRecord[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  return rows.map((row) =>
    Object.fromEntries(header.map((name, index) => [name, row[index] ?? ''])),
  );
}

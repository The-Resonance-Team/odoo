/**
 * Minimal RFC 4180 CSV reader for the Odoo chart-template files.
 *
 * Odoo reads these files with Python's csv module (account.chart.template
 * _parse_csv, addons/account/models/chart_template.py:1346-1400): quoted
 * fields may contain commas, a doubled quote is one quote, and an unquoted
 * field runs to the next comma or newline. Odoo then maps each row onto the
 * header names; empty cells are skipped later by the chart loader.
 */

/** Parse CSV text into raw rows. CR characters are dropped; a trailing newline adds no empty row. */
export function parseCsv(text: string): string[][] {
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
      field = '';
      rows.push(row);
      row = [];
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Map raw rows onto the header row, dropping all-empty rows (Odoo's csv.DictReader behavior). */
export function toObjects(rows: string[][]): Record<string, string>[] {
  const [header, ...body] = rows;
  if (!header) return [];
  return body
    .filter((row) => row.some((cell) => cell !== ''))
    .map((row) => Object.fromEntries(header.map((name, index) => [name, row[index] ?? ''])));
}

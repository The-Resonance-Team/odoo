/**
 * Minimal RFC4180 CSV parser, shared by the BG bundle generators.
 *
 * Odoo's chart-template CSVs are quoted with doubled quotes for an embedded
 * quote; no BG template field contains a newline, so a row is one line.
 * Parsing mirrors account.chart.template._parse_csv
 * (odoo-old/addons/account/models/chart_template.py:1347-1400): the header row
 * names the columns and empty values are skipped by the caller.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let index = 0;
  const length = text.length;
  while (index < length) {
    const char = text[index] as string;
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }
        inQuotes = false;
        index += 1;
        continue;
      }
      field += char;
      index += 1;
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      index += 1;
      continue;
    }
    if (char === ',') {
      row.push(field);
      field = '';
      index += 1;
      continue;
    }
    if (char === '\r') {
      index += 1;
      continue;
    }
    if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      index += 1;
      continue;
    }
    field += char;
    index += 1;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Header-keyed rows; a trailing empty line of the file is not a row. */
export function toObjects(rows: readonly string[][]): Record<string, string>[] {
  const [header, ...body] = rows;
  if (!header) return [];
  return body
    .filter((row) => row.some((value) => value !== ''))
    .map((row) => {
      const object: Record<string, string> = {};
      header.forEach((key, index) => {
        object[key] = row[index] ?? '';
      });
      return object;
    });
}

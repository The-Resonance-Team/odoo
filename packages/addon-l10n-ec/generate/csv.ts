/**
 * Minimal RFC4180 CSV parser used by the one-off Ecuador generators.
 *
 * Odoo's chart template parser (account.chart.template._parse_csv,
 * addons/account/models/chart_template.py:1347-1400) reads the template CSVs
 * with Python's csv module: quoted fields may contain commas and CRLF/LF line
 * endings, and a doubled quote is a literal quote. This parser keeps those
 * rules; the Ecuador template data has no embedded newline inside a field.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  while (i < text.length) {
    const c = text[i] as string;
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += c;
      i += 1;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (c === ',') {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (c === '\r') {
      i += 1;
      continue;
    }
    if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function toObjects(rows: string[][]): Record<string, string>[] {
  const header = rows[0] as string[];
  return rows
    .slice(1)
    .filter((r) => r.some((v) => v !== ''))
    .map((r) => {
      const o: Record<string, string> = {};
      header.forEach((h, idx) => {
        o[h] = r[idx] ?? '';
      });
      return o;
    });
}

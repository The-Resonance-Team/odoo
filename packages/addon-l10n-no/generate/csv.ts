/**
 * Minimal RFC 4180 CSV parser for the Odoo chart-template data files.
 *
 * Odoo reads these files with account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): quoted fields, doubled
 * quotes as an escape, and rows split on newlines. The l10n_no files contain
 * no embedded newlines; this parser keeps quoted newlines working anyway.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] as string;
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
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
  return rows.filter((entry) => entry.some((value) => value !== ''));
}

/** Map header row + data rows to one object per data row (missing cells are ''). */
export function toObjects(rows: string[][]): Record<string, string>[] {
  const header = rows[0] ?? [];
  return rows.slice(1).map((row) => {
    const record: Record<string, string> = {};
    header.forEach((key, index) => {
      record[key] = row[index] ?? '';
    });
    return record;
  });
}

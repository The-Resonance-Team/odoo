/**
 * Minimal RFC4180 CSV parser for the Odoo chart-template CSVs: quote-aware,
 * no embedded newlines in the pinned l10n_rw data.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i] as string;
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Header-keyed rows, filling absent trailing fields with ''. */
export function toObjects(rows: string[][]): Record<string, string>[] {
  const header = rows[0] as string[];
  return rows.slice(1).map((row) => {
    const out: Record<string, string> = {};
    header.forEach((key, index) => {
      out[key] = row[index] ?? '';
    });
    return out;
  });
}

/**
 * Minimal RFC4180 CSV parser (quote-aware) for the l10n_ma template data,
 * which has no embedded newlines.
 *
 * Mirrors the shape of Odoo's account.chart.template._parse_csv input handling
 * (odoo-old/addons/account/models/chart_template.py:1347-1400): fields may be
 * quoted, a doubled quote is a literal quote.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i] as string;
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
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

/** Header row to object keys, dropping blank trailing rows. */
export function toObjects(rows: string[][]): Record<string, string>[] {
  const header = rows[0] as string[];
  return rows
    .slice(1)
    .filter((row) => row.some((value) => value !== ''))
    .map((row) => {
      const record: Record<string, string> = {};
      header.forEach((name, index) => {
        record[name] = row[index] ?? '';
      });
      return record;
    });
}

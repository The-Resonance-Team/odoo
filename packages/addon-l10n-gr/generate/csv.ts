/**
 * Minimal RFC4180 CSV parser for the chart-template data (quote-aware).
 *
 * Mirrors the shape Odoo's `csv.DictReader` sees: duplicate header names stay
 * duplicate columns here, so a caller can inspect both values of the Greek tax
 * CSV's repeated `active` column (Odoo's dict keeps only the last one).
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  const n = text.length;
  while (i < n) {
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

/** One parsed CSV row: the header names (duplicates included) mapped by column index. */
export interface CsvTable {
  readonly header: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

export function parseCsvTable(text: string): CsvTable {
  const [header = [], ...rows] = parseCsv(text);
  return { header, rows };
}

/** Indexes of every column with this header name (the tax CSV repeats `active`). */
export function columnIndexes(table: CsvTable, name: string): number[] {
  return table.header.flatMap((column, index) => (column === name ? [index] : []));
}

export function cell(row: readonly string[], index: number): string {
  return index < 0 ? '' : (row[index] ?? '');
}

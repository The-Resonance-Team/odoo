/**
 * Minimal CSV reader for the Odoo template CSVs.
 *
 * Odoo's CSV export uses RFC 4180 quoting: fields are wrapped in double quotes,
 * an embedded quote is doubled (""""), and a comma or newline inside quotes is
 * part of the field. The l10n_lb_account files need exactly that much.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      if (char !== '"') {
        field += char;
      } else if (text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = false;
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
  return rows.filter((cells) => cells.some((cell) => cell !== ''));
}

export interface CsvTable {
  readonly header: readonly string[];
  readonly rows: readonly Readonly<Record<string, string>>[];
}

/** Parses a CSV whose first row is the header, keeping every cell as text. */
export function parseCsvTable(text: string): CsvTable {
  const [headerRow = [], ...dataRows] = parseCsv(text);
  const header = headerRow.map((name) => name.trim());
  const rows = dataRows.map((cells) =>
    Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ''])),
  );
  return { header, rows };
}

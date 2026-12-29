// Pure ports of Odoo 20 spreadsheet/utils/helpers.py

export const DEFAULT_COLUMN_WIDTH = 150;
export const MIN_COLUMNS = 26;
export const MIN_ROWS = 100;
export const DEFAULT_SHEET_ID = '918fd8b1-b6b0';

export function indexToColumnLetter(n: number): string {
  if (n < 0) throw new Error(`number must be positive. Got ${n}`);
  if (n < 26) return String.fromCharCode(65 + n);
  return indexToColumnLetter(Math.floor(n / 26) - 1) + indexToColumnLetter(n % 26);
}

export function toCellReference(col: number, row: number): string {
  return `${indexToColumnLetter(col)}${row + 1}`;
}

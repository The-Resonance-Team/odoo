// Port of Odoo 20 api_doc's static/src/components/doc_table.js decisions:
// table cell values, the (reversed) sort comparator, sort icons and classes.
import { type LocaleCompare, createLocaleCompare } from './model-search';

export const TABLE_TYPES = {
  Id: 'id',
  Code: 'code-like',
  Tooltip: 'tooltip',
} as const;

export interface TableCellObject {
  type?: string;
  value?: unknown;
  class?: string;
}

export type TableCell = string | number | boolean | null | undefined | TableCellObject;
export type SortOrder = 'asc' | 'desc';

/** Port of DocTable.getValue: object cells sort by their value, others as text. */
export function tableRowValue(row: TableCell): string {
  return String(row && typeof row === 'object' ? row.value : row);
}

/** Port of the computeItems comparator; ascending is Odoo's reversed compare. */
export function compareTableRows(
  a: readonly TableCell[],
  b: readonly TableCell[],
  sortBy: number,
  sortOrder: SortOrder,
  compare: LocaleCompare = createLocaleCompare(),
): number {
  const left = tableRowValue(a[sortBy]);
  const right = tableRowValue(b[sortBy]);
  return sortOrder === 'asc' ? compare(right, left) : compare(left, right);
}

/** Port of getSortIcon. */
export function tableSortIcon(
  sortBy: number,
  sortOrder: SortOrder,
  rowIndex: number,
): 'swap_vert' | 'arrow_upward' | 'arrow_downward' {
  if (sortBy !== rowIndex) {
    return 'swap_vert';
  }
  return sortOrder === 'asc' ? 'arrow_upward' : 'arrow_downward';
}

/**
 * Port of getClass. Odoo compares row.type to the literal "code" while
 * TABLE_TYPES.Code is "code-like", so the monospace class is never applied;
 * the port keeps that behavior.
 */
export function tableRowClass(row: TableCell): string {
  const classes: string[] = [];
  if (row && typeof row === 'object') {
    if (row.type === 'code') {
      classes.push('font-monospace');
    }
    if (row.class) {
      classes.push(row.class);
    }
  }
  return classes.join(' ');
}

// Pure port of the Odoo 20 `purchase_product_matrix` grid storage and wire
// format (models/purchase.py:21-29,31-32) and of the JSON the matrix dialog
// exchanges (product_matrix static/src/js/product_matrix_dialog.js and
// matrix_configurator_hook.js). Recordsets, the onchange dispatch and the
// dialog itself stay with the caller.
//
// Sources:
//   odoo-old/addons/purchase_product_matrix/models/purchase.py:21-29,31-32
//   odoo-old/addons/purchase_product_matrix/static/src/js/purchase_product_field.js

import type {
  GridHeaderCell,
  TemplateMatrix,
  TemplateMatrixCell,
  TemplateMatrixRowCell,
} from '@odoo/addon-product-matrix';

/** One header cell of the stored matrix JSON (`_grid_header_cell` output). */
export interface GridMatrixWireHeaderCell {
  readonly name: string;
  readonly currency_id?: number;
  readonly price?: number;
}

/** One quantity cell of the stored matrix JSON (`_get_template_matrix` output). */
export interface GridMatrixWireQuantityCell {
  readonly ptav_ids: readonly number[];
  readonly qty: number;
  readonly is_possible_combination: boolean;
}

export type GridMatrixWireRow = readonly [
  GridMatrixWireHeaderCell,
  ...GridMatrixWireQuantityCell[],
];

/** The `json.dumps(matrix)` value kept in purchase.order.grid. */
export interface GridMatrixWire {
  readonly header: readonly GridMatrixWireHeaderCell[];
  readonly matrix: readonly GridMatrixWireRow[];
}

/** One dirty cell of the dialog's `changes` list. */
export interface GridCellChange {
  readonly qty: number;
  readonly ptavIds: readonly number[];
}

/** `json.loads(self.grid)`: what the dialog writes back to the grid field. */
export interface GridPayload {
  readonly productTemplateId: number;
  readonly changes: readonly GridCellChange[];
  /** `grid.get('sequence') is not None`; null when absent or JSON null. */
  readonly sequence: number | null;
}

function encodeHeaderCell(cell: GridHeaderCell): GridMatrixWireHeaderCell {
  const wire: { name: string; currency_id?: number; price?: number } = { name: cell.name };
  if (cell.currencyId !== undefined) wire.currency_id = cell.currencyId;
  if (cell.price !== undefined) wire.price = cell.price;
  return wire;
}

function encodeQuantityCell(cell: TemplateMatrixCell): GridMatrixWireQuantityCell {
  return {
    ptav_ids: [...cell.ptavIds],
    qty: cell.qty,
    is_possible_combination: cell.isPossibleCombination,
  };
}

function encodeRow(row: readonly TemplateMatrixRowCell[]): GridMatrixWireRow {
  const [rowHeader, ...quantityCells] = row;
  if (rowHeader === undefined || 'ptavIds' in rowHeader) {
    throw new Error('matrix row has no header cell');
  }
  return [
    encodeHeaderCell(rowHeader),
    ...quantityCells.map((cell) => {
      if (!('ptavIds' in cell)) throw new Error('matrix row header in a quantity column');
      return encodeQuantityCell(cell);
    }),
  ];
}

/**
 * `json.dumps(self._get_matrix(...))` (_set_grid_up, :29) and the JSON the
 * dialog reads back (`JSON.parse(jsonInfo)`). Python's json.dumps spaces are
 * dropped; the JSON value is the same.
 */
export function encodeGridMatrix(matrix: TemplateMatrix): string {
  const wire: GridMatrixWire = {
    header: matrix.header.map(encodeHeaderCell),
    matrix: matrix.matrix.map(encodeRow),
  };
  return JSON.stringify(wire);
}

/** The dialog's `JSON.parse(jsonInfo)`: the typed matrix wire value. */
export function decodeGridMatrix(grid: string): GridMatrixWire {
  return JSON.parse(grid) as GridMatrixWire;
}

/**
 * `json.loads(self.grid)` in _apply_grid (:37-40,98): the dialog's
 * `{changes, product_template_id, sequence}` payload. A malformed payload
 * raises instead of Python's KeyError/JSONDecodeError.
 */
export function decodeGridPayload(grid: string): GridPayload {
  const parsed: unknown = JSON.parse(grid);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('grid payload is not an object');
  }
  const payload = parsed as {
    product_template_id?: unknown;
    changes?: unknown;
    sequence?: unknown;
  };
  if (typeof payload.product_template_id !== 'number') {
    throw new Error('grid payload has no product_template_id');
  }
  if (!Array.isArray(payload.changes)) throw new Error('grid payload has no changes');
  const changes = payload.changes.map((change: unknown): GridCellChange => {
    if (typeof change !== 'object' || change === null) {
      throw new Error('grid change is not an object');
    }
    const cell = change as { qty?: unknown; ptav_ids?: unknown };
    if (typeof cell.qty !== 'number') throw new Error('grid change has no qty');
    if (
      !Array.isArray(cell.ptav_ids) ||
      !cell.ptav_ids.every((id: unknown) => typeof id === 'number')
    ) {
      throw new Error('grid change has no ptav_ids');
    }
    return { qty: cell.qty, ptavIds: cell.ptav_ids };
  });
  return {
    productTemplateId: payload.product_template_id,
    changes,
    sequence: typeof payload.sequence === 'number' ? payload.sequence : null,
  };
}

export interface GridSetupPlan {
  readonly gridUpdate: false;
  readonly grid: string;
}

/**
 * _set_grid_up (:25-29): selecting a template resets grid_update and stores
 * the serialized matrix in grid. Null when no template is selected (an empty
 * many2one is false).
 */
export function planGridSetup(
  productTemplateId: number | null,
  matrix: TemplateMatrix,
): GridSetupPlan | null {
  if (!productTemplateId) return null;
  return { gridUpdate: false, grid: encodeGridMatrix(matrix) };
}

/** `if self.grid and self.grid_update` (_apply_grid, :36). */
export function shouldApplyGrid(grid: string | null, gridUpdate: boolean): boolean {
  return Boolean(grid) && gridUpdate;
}

/**
 * _must_delete_date_planned (:31-32): the grid field also drops date_planned
 * from the onchange order_line commands. `parentMustDelete` is the inherited
 * purchase decision for the field (purchase's `order_line` check).
 */
export function mustDeleteDatePlanned(fieldName: string, parentMustDelete: boolean): boolean {
  return parentMustDelete || fieldName === 'grid';
}

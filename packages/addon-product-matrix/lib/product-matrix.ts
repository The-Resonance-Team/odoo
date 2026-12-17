// Pure port of the Odoo 20 `product_matrix` template values
// (`models/product_template.py`): the combination count and its warning, the
// grid header cell and the matrix rows. The bus notification, recordsets,
// currency conversion and context stay with the caller.
//
// Sources:
//   odoo-old/addons/product_matrix/models/product_template.py:13-119

import { pythonSum } from '@odoo/pkg-tax/python-sum';

/** `MATRIX_COMBINATION_LIMIT` (`:7`). */
export const MATRIX_COMBINATION_LIMIT = 5000;

/** `_get_matrix_combination_count` (`:32-37`): math.prod of the active values per line. */
export function computeMatrixCombinationCount(activeValueCounts: readonly number[]): number {
  return activeValueCounts.reduce((product, count) => product * count, 1);
}

export interface MatrixTemplateSize {
  readonly purchaseOk: boolean;
  readonly combinationCount: number;
  readonly displayName: string;
}

export interface TooManyCombinationsWarning {
  readonly templateDisplayNames: readonly string[];
  readonly type: 'warning';
  readonly title: string;
  readonly message: string;
  readonly sticky: true;
}

/**
 * The `_create_variant_ids` warning (`:13-30`): purchase-ok templates whose
 * active combination count exceeds the limit. The `_bus_send` stays out.
 */
export function planTooManyCombinationsWarning(
  templates: readonly MatrixTemplateSize[],
): TooManyCombinationsWarning | null {
  const tooBig = templates.filter(
    (template) => template.purchaseOk && template.combinationCount > MATRIX_COMBINATION_LIMIT,
  );
  if (tooBig.length === 0) return null;
  const products = tooBig.map((template) => template.displayName).join(', ');
  return {
    templateDisplayNames: tooBig.map((template) => template.displayName),
    type: 'warning',
    title: 'Too many combinations',
    message:
      `${products} have more than ${MATRIX_COMBINATION_LIMIT} attribute combinations and cannot be selected through the grid entry. ` +
      'Consider splitting them into several products.',
    sticky: true,
  };
}

export interface MatrixAttributeValue {
  readonly id: number;
  readonly name: string;
  readonly priceExtra: number;
}

export interface GridHeaderCellOptions {
  /** `display_extra`, true by default; the matrix passes `display_extra_price` (false by default). */
  readonly displayExtra?: boolean;
  /** `to_currency.id`, written only when an extra price is displayed. */
  readonly toCurrencyId: number;
  /** `fro_currency._convert(extra_price, to_currency, company)`; the caller resolves rates. */
  readonly convertPrice: (amount: number) => number;
}

export interface GridHeaderCell {
  readonly name: string;
  readonly currencyId?: number;
  readonly price?: number;
}

/** Python truthiness of a number: only 0.0 (and -0.0) is false; NaN is true. */
function isTruthyNumber(value: number): boolean {
  return value !== 0;
}

/** `_grid_header_cell` (`:101-119`): names joined by a bullet, converted extra price. */
export function gridHeaderCell(
  attributes: readonly MatrixAttributeValue[],
  options: GridHeaderCellOptions,
): GridHeaderCell {
  const name =
    attributes.length > 0 ? attributes.map((attribute) => attribute.name).join(' • ') : ' ';
  const extraPrice =
    (options.displayExtra ?? true)
      ? pythonSum(attributes.map((attribute) => attribute.priceExtra))
      : 0;
  if (!isTruthyNumber(extraPrice)) return { name };
  return { name, currencyId: options.toCurrencyId, price: options.convertPrice(extraPrice) };
}

export interface MatrixAttributeLine {
  /** `line.product_template_value_ids._only_active()`, in record order. */
  readonly activeValues: readonly MatrixAttributeValue[];
}

export interface TemplateMatrixInput {
  /** `self.valid_product_template_attribute_line_ids`. */
  readonly attributeLines: readonly MatrixAttributeLine[];
  readonly displayName: string;
  /** `context.get('show_template_name_in_grid')`. */
  readonly showTemplateNameInGrid?: boolean;
  /** `kwargs.get('display_extra_price', False)`. */
  readonly displayExtraPrice?: boolean;
  readonly toCurrencyId: number;
  readonly convertPrice: (amount: number) => number;
  /** `self._is_combination_possible(combination)`. */
  readonly isCombinationPossible: (combination: readonly number[]) => boolean;
}

export interface TemplateMatrixCell {
  readonly ptavIds: readonly number[];
  readonly qty: number;
  readonly isPossibleCombination: boolean;
}

export type TemplateMatrixRowCell = GridHeaderCell | TemplateMatrixCell;

export interface TemplateMatrix {
  readonly header: readonly GridHeaderCell[];
  readonly matrix: readonly (readonly TemplateMatrixRowCell[])[];
}

/** `itertools.zip_longest(*([iter(items)] * count))` over one shared iterator. */
function zipLongest(
  items: readonly (readonly number[])[],
  count: number,
): (readonly number[] | undefined)[][] {
  if (count === 0) return [];
  const rows: (readonly number[] | undefined)[][] = [];
  for (let index = 0; index < items.length; index += count) {
    const row: (readonly number[] | undefined)[] = items.slice(index, index + count);
    while (row.length < count) row.push(undefined); // fillvalue None
    rows.push(row);
  }
  return rows;
}

/** `_get_template_matrix` (`:39-95`): header cells and one row per first-line value. */
export function buildTemplateMatrix(input: TemplateMatrixInput): TemplateMatrix {
  const firstLine = input.attributeLines[0];
  if (firstLine === undefined)
    throw new Error('valid_product_template_attribute_line_ids is empty');
  const firstLineAttributes = firstLine.activeValues;
  const attributeIdsByLine = input.attributeLines.map((line) =>
    line.activeValues.map((value) => value.id),
  );
  const cellOptions: GridHeaderCellOptions = {
    displayExtra: input.displayExtraPrice ?? false,
    toCurrencyId: input.toCurrencyId,
    convertPrice: input.convertPrice,
  };

  const header: GridHeaderCell[] = [
    { name: input.showTemplateNameInGrid ? input.displayName : '' },
    ...firstLineAttributes.map((attribute) => gridHeaderCell([attribute], cellOptions)),
  ];

  // result = [x + [y] for y in pool for x in result]
  let combinations: number[][] = [[]];
  for (const pool of attributeIdsByLine) {
    const next: number[][] = [];
    for (const valueId of pool) {
      for (const combination of combinations) next.push([...combination, valueId]);
    }
    combinations = next;
  }

  const valuesById = new Map<number, MatrixAttributeValue>();
  for (const line of input.attributeLines) {
    for (const value of line.activeValues) valuesById.set(value.id, value);
  }

  const matrix: TemplateMatrixRowCell[][] = [];
  for (const row of zipLongest(combinations, firstLineAttributes.length)) {
    const first = row[0];
    if (first === undefined) throw new Error('matrix row is empty');
    const rowHeaderCell = gridHeaderCell(
      first.slice(1).map((id) => {
        const value = valuesById.get(id);
        if (value === undefined) throw new Error(`unknown product template attribute value ${id}`);
        return value;
      }),
      cellOptions,
    );
    const cells: TemplateMatrixRowCell[] = [rowHeaderCell];
    for (const cell of row) {
      if (cell === undefined) throw new Error('matrix row cell is None');
      const isPossibleCombination = input.isCombinationPossible(cell);
      const ptavIds = [...cell].sort((left, right) => left - right);
      cells.push({ ptavIds, qty: 0, isPossibleCombination });
    }
    matrix.push(cells);
  }

  return { header, matrix };
}

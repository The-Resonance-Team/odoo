import { describe, expect, test } from 'bun:test';

import {
  encodeGrid,
  MultipleSaleLinesError,
  parseGrid,
  planGridApplication,
  planGridLoad,
  splitCombination,
} from '../index';

import type {
  CombinationAttributeValue,
  GridApplicationInput,
  GridCellChange,
  GridOrderLine,
} from '../index';
import type { TemplateMatrix } from '@odoo/addon-product-matrix';

// Odoo source: odoo-old/addons/sale_product_matrix/models/sale_order.py:26-133.
// The addon ships no tests/ directory, so the cases are derived from the source.

const matrix: TemplateMatrix = {
  header: [{ name: '' }, { name: 'A' }],
  matrix: [[{ name: 'X' }, { ptavIds: [1, 3], qty: 0, isPossibleCombination: true }]],
};

const value = (
  id: number,
  createVariant: CombinationAttributeValue['createVariant'],
): CombinationAttributeValue => ({ id, createVariant });

const line = (overrides: Partial<GridOrderLine> = {}): GridOrderLine => ({
  id: 1,
  productId: 10,
  noVariantAttributeValueIds: [],
  productUomQty: 0,
  comboItemId: null,
  ...overrides,
});

const cell = (ptavIds: number[], qty: number): GridCellChange => ({ ptavIds, qty });

const input = (overrides: Partial<GridApplicationInput> = {}): GridApplicationInput => ({
  state: 'draft',
  orderLines: [],
  changes: [],
  resolveAttributeValue: (id) => value(id, 'always'),
  createProductVariant: () => 10,
  ...overrides,
});

describe('parseGrid (json.loads(self.grid), :49)', () => {
  test('reads the dialog payload', () => {
    expect(
      parseGrid(
        '{"changes": [{"qty": 2, "ptav_ids": [3, 1]}], "product_template_id": 7, "sequence": 0}',
      ),
    ).toEqual({
      productTemplateId: 7,
      changes: [{ ptavIds: [3, 1], qty: 2 }],
      sequence: 0,
    });
  });

  test('a missing sequence stays undefined', () => {
    expect(parseGrid('{"changes": [], "product_template_id": 7}').sequence).toBeUndefined();
  });
});

describe('encodeGrid (json.dumps(matrix), :43)', () => {
  test('the matrix round-trips through JSON', () => {
    expect(JSON.parse(encodeGrid(matrix))).toEqual(matrix);
  });
});

describe('planGridLoad (_set_grid_up, :37-43)', () => {
  test('no template changes nothing', () => {
    expect(planGridLoad(null, matrix)).toBeNull();
    expect(planGridLoad(undefined, matrix)).toBeNull();
  });

  test('a template stores the matrix and clears grid_update', () => {
    const plan = planGridLoad(7, matrix);
    expect(plan).not.toBeNull();
    expect(plan?.gridUpdate).toBe(false);
    expect(JSON.parse(plan?.grid ?? '')).toEqual(matrix);
  });
});

describe('splitCombination (:57-59)', () => {
  test('keeps the combination order and splits on no_variant', () => {
    expect(
      splitCombination([value(9, 'no_variant'), value(2, 'always'), value(5, 'dynamic')]),
    ).toEqual({
      variantAttributeValueIds: [2, 5],
      noVariantAttributeValueIds: [9],
    });
  });

  test('a combination without no_variant values has none', () => {
    expect(splitCombination([value(2, 'always')]).noVariantAttributeValueIds).toEqual([]);
  });
});

describe('planGridApplication (_apply_grid, :45-133)', () => {
  test('a cell whose quantity equals the lines total changes nothing', () => {
    expect(
      planGridApplication(
        input({
          orderLines: [line({ productUomQty: 3 }), line({ id: 2, productUomQty: 4 })],
          changes: [cell([1], 7)],
        }),
      ),
    ).toEqual([]);
  });

  test('one matching line is written with the cell quantity', () => {
    expect(
      planGridApplication(
        input({ orderLines: [line({ productUomQty: 2 })], changes: [cell([1], 5)] }),
      ),
    ).toEqual([{ type: 'updateQuantity', lineIds: [1], productUomQty: 5 }]);
  });

  test('a zero cell removes draft and sent lines but zeroes other states', () => {
    const orderLines = [line({ productUomQty: 2 })];
    expect(
      planGridApplication(input({ state: 'draft', orderLines, changes: [cell([1], 0)] })),
    ).toEqual([{ type: 'remove', lineIds: [1] }]);
    expect(
      planGridApplication(input({ state: 'sent', orderLines, changes: [cell([1], 0)] })),
    ).toEqual([{ type: 'remove', lineIds: [1] }]);
    expect(
      planGridApplication(input({ state: 'sale', orderLines, changes: [cell([1], 0)] })),
    ).toEqual([{ type: 'updateQuantity', lineIds: [1], productUomQty: 0 }]);
  });

  test('a quantity change on several matching lines raises', () => {
    const run = () =>
      planGridApplication(
        input({ orderLines: [line(), line({ id: 2 })], changes: [cell([1], 5)] }),
      );
    expect(run).toThrow(MultipleSaleLinesError);
    expect(run).toThrow(
      'You cannot change the quantity of a product present in multiple sale lines.',
    );
  });

  test('no matching line creates one with the no-variant values', () => {
    expect(
      planGridApplication(
        input({
          changes: [cell([1, 2], 3)],
          resolveAttributeValue: (id) => value(id, id === 2 ? 'no_variant' : 'always'),
          createProductVariant: () => 42,
        }),
      ),
    ).toEqual([
      {
        type: 'create',
        values: { productId: 42, productUomQty: 3, noVariantAttributeValueIds: [2] },
      },
    ]);
  });

  test('the grid sequence is copied into new lines only when it is not None', () => {
    const base = { changes: [cell([1], 1)] };
    const valuesOf = (sequence?: number | null) => {
      const action = planGridApplication(input({ ...base, sequence }))[0];
      return action?.type === 'create' ? action.values : null;
    };
    expect(valuesOf(0)).toEqual({
      productId: 10,
      productUomQty: 1,
      noVariantAttributeValueIds: [],
      sequence: 0,
    });
    expect(valuesOf(5)?.sequence).toBe(5);
    expect(valuesOf(null)).toEqual({
      productId: 10,
      productUomQty: 1,
      noVariantAttributeValueIds: [],
    });
    expect(valuesOf(undefined)).toEqual({
      productId: 10,
      productUomQty: 1,
      noVariantAttributeValueIds: [],
    });
  });

  test('a combo item line is not matched', () => {
    expect(
      planGridApplication(
        input({ orderLines: [line({ comboItemId: 3 })], changes: [cell([1], 5)] }),
      ),
    ).toEqual([
      {
        type: 'create',
        values: { productId: 10, productUomQty: 5, noVariantAttributeValueIds: [] },
      },
    ]);
  });

  test('the no-variant ids compare in order, like recordset ids', () => {
    expect(
      planGridApplication(
        input({
          orderLines: [line({ noVariantAttributeValueIds: [1, 2] })],
          changes: [cell([2, 1], 5)],
          resolveAttributeValue: (id) => value(id, 'no_variant'),
        }),
      ),
    ).toEqual([
      {
        type: 'create',
        values: { productId: 10, productUomQty: 5, noVariantAttributeValueIds: [2, 1] },
      },
    ]);
  });

  test('cells are planned in order', () => {
    expect(
      planGridApplication(
        input({
          orderLines: [line({ productUomQty: 1 })],
          changes: [cell([1], 2), cell([2], 4)],
          createProductVariant: (combination) => (combination[0] === 1 ? 10 : 20),
        }),
      ),
    ).toEqual([
      { type: 'updateQuantity', lineIds: [1], productUomQty: 2 },
      {
        type: 'create',
        values: { productId: 20, productUomQty: 4, noVariantAttributeValueIds: [] },
      },
    ]);
  });
});

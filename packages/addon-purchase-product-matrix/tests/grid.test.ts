import { describe, expect, test } from 'bun:test';

import {
  decodeGridMatrix,
  decodeGridPayload,
  encodeGridMatrix,
  mustDeleteDatePlanned,
  planGridSetup,
  shouldApplyGrid,
} from '../index';

import type { TemplateMatrix } from '@odoo/addon-product-matrix';

// Odoo source: odoo-old/addons/purchase_product_matrix/models/purchase.py
// (:21-29,31-32) and the matrix dialog JSON contract.

const matrix: TemplateMatrix = {
  header: [{ name: '' }, { name: 'A', currencyId: 2, price: 3 }, { name: 'B' }],
  matrix: [
    [
      { name: 'X' },
      { ptavIds: [1, 3], qty: 0, isPossibleCombination: true },
      { ptavIds: [2, 3], qty: 0, isPossibleCombination: false },
    ],
  ],
};

describe('encodeGridMatrix and decodeGridMatrix', () => {
  test('writes the Odoo wire keys (ptav_ids, is_possible_combination, currency_id, price)', () => {
    expect(decodeGridMatrix(encodeGridMatrix(matrix))).toEqual({
      header: [{ name: '' }, { name: 'A', currency_id: 2, price: 3 }, { name: 'B' }],
      matrix: [
        [
          { name: 'X' },
          { ptav_ids: [1, 3], qty: 0, is_possible_combination: true },
          { ptav_ids: [2, 3], qty: 0, is_possible_combination: false },
        ],
      ],
    });
  });

  test('omits an undefined currency and price like the Odoo header cell', () => {
    const wire = decodeGridMatrix(encodeGridMatrix(matrix));
    expect(wire.header[2]).toEqual({ name: 'B' });
  });

  test('keeps the quantity cells values', () => {
    const filled: TemplateMatrix = {
      ...matrix,
      matrix: [
        [
          { name: 'X' },
          { ptavIds: [3, 1], qty: 8.2, isPossibleCombination: true },
          { ptavIds: [2, 3], qty: -1, isPossibleCombination: false },
        ],
      ],
    };
    const wire = decodeGridMatrix(encodeGridMatrix(filled));
    expect(wire.matrix[0]?.[1]).toEqual({
      ptav_ids: [3, 1],
      qty: 8.2,
      is_possible_combination: true,
    });
  });

  test('a row without a header cell raises', () => {
    const malformed: TemplateMatrix = {
      header: [],
      matrix: [[{ ptavIds: [1], qty: 0, isPossibleCombination: true }]],
    };
    expect(() => encodeGridMatrix(malformed)).toThrow('matrix row has no header cell');
  });
});

describe('planGridSetup (_set_grid_up, purchase.py:25-29)', () => {
  test('no selected template is no plan', () => {
    expect(planGridSetup(null, matrix)).toBeNull();
  });

  test('a selected template resets grid_update and stores the matrix', () => {
    const plan = planGridSetup(7, matrix);
    expect(plan?.gridUpdate).toBe(false);
    expect(decodeGridMatrix(plan?.grid ?? '')).toEqual(decodeGridMatrix(encodeGridMatrix(matrix)));
  });
});

describe('decodeGridPayload (json.loads(self.grid), purchase.py:37-40,98)', () => {
  test('maps the dialog payload to camelCase', () => {
    expect(
      decodeGridPayload(
        JSON.stringify({
          changes: [
            { qty: 4, ptav_ids: [1, 2] },
            { qty: 0, ptav_ids: [3] },
          ],
          product_template_id: 7,
          sequence: 10,
        }),
      ),
    ).toEqual({
      productTemplateId: 7,
      changes: [
        { qty: 4, ptavIds: [1, 2] },
        { qty: 0, ptavIds: [3] },
      ],
      sequence: 10,
    });
  });

  test('a missing sequence is null, a zero sequence is kept (grid.get is not None)', () => {
    const base = { changes: [], product_template_id: 7 };
    expect(decodeGridPayload(JSON.stringify(base)).sequence).toBeNull();
    expect(decodeGridPayload(JSON.stringify({ ...base, sequence: null })).sequence).toBeNull();
    expect(decodeGridPayload(JSON.stringify({ ...base, sequence: 0 })).sequence).toBe(0);
  });

  test('a malformed payload raises instead of a KeyError', () => {
    expect(() => decodeGridPayload('{"changes": []}')).toThrow('product_template_id');
    expect(() => decodeGridPayload('{"product_template_id": 7}')).toThrow('changes');
    expect(() => decodeGridPayload('not json')).toThrow();
  });
});

describe('shouldApplyGrid (_apply_grid guard, purchase.py:36)', () => {
  test('needs both the grid content and grid_update', () => {
    expect(shouldApplyGrid('{}', true)).toBe(true);
    expect(shouldApplyGrid('{}', false)).toBe(false);
    expect(shouldApplyGrid('', true)).toBe(false);
    expect(shouldApplyGrid(null, true)).toBe(false);
  });
});

describe('mustDeleteDatePlanned (_must_delete_date_planned, purchase.py:31-32)', () => {
  test('keeps the inherited decision and adds the grid field', () => {
    expect(mustDeleteDatePlanned('grid', false)).toBe(true);
    expect(mustDeleteDatePlanned('order_line', false)).toBe(false);
    expect(mustDeleteDatePlanned('order_line', true)).toBe(true);
    expect(mustDeleteDatePlanned('partner_id', true)).toBe(true);
    expect(mustDeleteDatePlanned('partner_id', false)).toBe(false);
  });
});

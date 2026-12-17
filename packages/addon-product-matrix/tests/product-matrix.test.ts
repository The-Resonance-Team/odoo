import { describe, expect, test } from 'bun:test';

import {
  buildTemplateMatrix,
  computeMatrixCombinationCount,
  gridHeaderCell,
  MATRIX_COMBINATION_LIMIT,
  planTooManyCombinationsWarning,
} from '../index';

import type { MatrixAttributeValue } from '../index';

// Odoo source: odoo-old/addons/product_matrix/models/product_template.py.
// product_matrix has no Python behavioral tests (tests/common.py only builds data),
// so the cases below are derived from the source.

const value = (id: number, name: string, priceExtra = 0): MatrixAttributeValue => ({
  id,
  name,
  priceExtra,
});

const options = { toCurrencyId: 2, convertPrice: (amount: number) => amount * 2 };

describe('computeMatrixCombinationCount', () => {
  test('math.prod of the active values per line (product_template.py:32-37)', () => {
    expect(computeMatrixCombinationCount([])).toBe(1);
    expect(computeMatrixCombinationCount([2])).toBe(2);
    expect(computeMatrixCombinationCount([2, 3, 4])).toBe(24);
    expect(computeMatrixCombinationCount([0, 5])).toBe(0);
  });
});

describe('planTooManyCombinationsWarning', () => {
  const template = (purchaseOk: boolean, combinationCount: number, displayName: string) => ({
    purchaseOk,
    combinationCount,
    displayName,
  });

  test('the limit is 5000 (product_template.py:7)', () => {
    expect(MATRIX_COMBINATION_LIMIT).toBe(5000);
    expect(planTooManyCombinationsWarning([template(true, 5000, 'A')])).toBeNull();
  });

  test('only purchase-ok templates over the limit warn (product_template.py:17)', () => {
    expect(planTooManyCombinationsWarning([template(false, 5001, 'A')])).toBeNull();
    expect(planTooManyCombinationsWarning([template(true, 5001, 'A')])).not.toBeNull();
  });

  test('the message lists the display names and the limit', () => {
    const warning = planTooManyCombinationsWarning([
      template(true, 6000, 'Shirt'),
      template(true, 5001, 'Mug'),
      template(true, 10, 'Pen'),
    ]);
    expect(warning).toEqual({
      templateDisplayNames: ['Shirt', 'Mug'],
      type: 'warning',
      title: 'Too many combinations',
      message:
        'Shirt, Mug have more than 5000 attribute combinations and cannot be selected through the grid entry. Consider splitting them into several products.',
      sticky: true,
    });
  });
});

describe('gridHeaderCell', () => {
  test('no attribute is a single space (product_template.py:112-114)', () => {
    expect(gridHeaderCell([], options)).toEqual({ name: ' ' });
  });

  test('names are joined by a bullet', () => {
    expect(gridHeaderCell([value(1, 'Small'), value(2, 'Red')], options)).toEqual({
      name: 'Small • Red',
    });
  });

  test('the extra price is summed and converted', () => {
    expect(gridHeaderCell([value(1, 'A', 10), value(2, 'B', -4)], options)).toEqual({
      name: 'A • B',
      currencyId: 2,
      price: 12,
    });
  });

  test('display_extra false hides the price', () => {
    expect(gridHeaderCell([value(1, 'A', 10)], { ...options, displayExtra: false })).toEqual({
      name: 'A',
    });
  });

  test('a zero extra price writes no currency', () => {
    expect(gridHeaderCell([value(1, 'A', 0)], options)).toEqual({ name: 'A' });
  });

  test('the sum is CPython 3.12 compensated sum', () => {
    expect(
      gridHeaderCell([value(1, 'A', 1e16), value(2, 'B', 1), value(3, 'C', -1e16)], {
        toCurrencyId: 2,
        convertPrice: (amount: number) => amount,
      }),
    ).toEqual({ name: 'A • B • C', currencyId: 2, price: 1 });
  });

  test('NaN is truthy, like Python', () => {
    const cell = gridHeaderCell([value(1, 'A', NaN)], options);
    expect(Number.isNaN(cell.price)).toBe(true);
  });
});

describe('buildTemplateMatrix', () => {
  const base = {
    displayName: 'Matrix',
    toCurrencyId: 2,
    convertPrice: (amount: number) => amount,
    isCombinationPossible: () => true,
  };

  test('one header per first-line value and one row per zip_longest row', () => {
    const result = buildTemplateMatrix({
      ...base,
      attributeLines: [
        { activeValues: [value(1, 'A'), value(2, 'B')] },
        { activeValues: [value(3, 'X'), value(4, 'Y')] },
      ],
      isCombinationPossible: (combination) => combination[0] === 1,
    });
    expect(result.header).toEqual([{ name: '' }, { name: 'A' }, { name: 'B' }]);
    expect(result.matrix).toEqual([
      [
        { name: 'X' },
        { ptavIds: [1, 3], qty: 0, isPossibleCombination: true },
        { ptavIds: [2, 3], qty: 0, isPossibleCombination: false },
      ],
      [
        { name: 'Y' },
        { ptavIds: [1, 4], qty: 0, isPossibleCombination: true },
        { ptavIds: [2, 4], qty: 0, isPossibleCombination: false },
      ],
    ]);
  });

  test('show_template_name_in_grid puts the template display name first', () => {
    const result = buildTemplateMatrix({
      ...base,
      showTemplateNameInGrid: true,
      attributeLines: [{ activeValues: [value(1, 'A')] }],
    });
    expect(result.header[0]).toEqual({ name: 'Matrix' });
  });

  test('the possibility is checked before the cell is sorted', () => {
    const seen: number[][] = [];
    const result = buildTemplateMatrix({
      ...base,
      attributeLines: [
        { activeValues: [value(9, 'Nine'), value(1, 'One')] },
        { activeValues: [value(5, 'Five')] },
      ],
      isCombinationPossible: (combination) => {
        seen.push([...combination]);
        return true;
      },
    });
    expect(seen).toEqual([
      [9, 5],
      [1, 5],
    ]);
    expect(result.matrix).toHaveLength(1);
    expect(result.matrix[0]?.[1]).toEqual({ ptavIds: [5, 9], qty: 0, isPossibleCombination: true });
  });

  test('a single attribute line has one row per value and an empty row header', () => {
    const result = buildTemplateMatrix({
      ...base,
      attributeLines: [{ activeValues: [value(1, 'A'), value(2, 'B')] }],
    });
    expect(result.matrix).toEqual([
      [
        { name: ' ' },
        { ptavIds: [1], qty: 0, isPossibleCombination: true },
        { ptavIds: [2], qty: 0, isPossibleCombination: true },
      ],
    ]);
  });

  test('no active first-line value means no row (zip_longest of no iterator)', () => {
    const result = buildTemplateMatrix({
      ...base,
      attributeLines: [{ activeValues: [] }, { activeValues: [value(3, 'X')] }],
    });
    expect(result.header).toEqual([{ name: '' }]);
    expect(result.matrix).toEqual([]);
  });

  test('an attribute-less template raises like attribute_lines[0]', () => {
    expect(() => buildTemplateMatrix({ ...base, attributeLines: [] })).toThrow(
      'valid_product_template_attribute_line_ids is empty',
    );
  });
});

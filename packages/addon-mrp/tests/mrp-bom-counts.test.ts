import { describe, expect, test } from 'bun:test';

import {
  computeComponentCount,
  computeOperationCount,
  computeSubassemblyCount,
  explodeBomLines,
} from '../index';
import type { ExplodedBomLine } from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_bom.py.

describe('computeComponentCount', () => {
  // _compute_component_count, mrp_bom.py:108-114.
  test('a saved BOM counts its lines', () => {
    expect(computeComponentCount({ bomId: 1n, originComponentCount: 7, bomLineCount: 3 })).toBe(3);
  });

  test('a new record keeps its origin count', () => {
    expect(computeComponentCount({ bomId: null, originComponentCount: 7, bomLineCount: 3 })).toBe(
      7,
    );
  });
});

const line = (
  id: bigint,
  childBomId: bigint | null,
  childLines?: ExplodedBomLine[],
): ExplodedBomLine => ({
  id,
  childBomId,
  childLines,
});

describe('explodeBomLines', () => {
  // _get_exploded_bom_data, mrp_bom.py:512-529.
  test('flat lines keep their order and have no subassembly', () => {
    expect(explodeBomLines([line(1n, null), line(2n, null)])).toEqual({
      explodedBomLineIds: [1n, 2n],
      subassemblyCount: 0,
    });
  });

  test('nested lines are depth-first and each child BOM counts once', () => {
    const lines = [
      line(1n, 10n, [line(2n, 20n, [line(3n, null)]), line(4n, null)]),
      line(5n, null),
    ];
    expect(explodeBomLines(lines)).toEqual({
      explodedBomLineIds: [1n, 2n, 3n, 4n, 5n],
      subassemblyCount: 2,
    });
  });

  test('a child BOM without lines still counts as a subassembly', () => {
    expect(explodeBomLines([line(1n, 10n, [])])).toEqual({
      explodedBomLineIds: [1n],
      subassemblyCount: 1,
    });
  });
});

describe('computeSubassemblyCount', () => {
  // _compute_subassembly_count, mrp_bom.py:116-123.
  test('a saved BOM counts subassemblies through its lines', () => {
    expect(
      computeSubassemblyCount({
        bomId: 1n,
        originSubassemblyCount: 9,
        lines: [line(1n, 10n, [line(2n, 20n)]), line(3n, null)],
      }),
    ).toBe(2);
  });

  test('a new record keeps its origin count', () => {
    expect(
      computeSubassemblyCount({ bomId: null, originSubassemblyCount: 9, lines: [line(1n, 10n)] }),
    ).toBe(9);
  });
});

describe('computeOperationCount', () => {
  // _compute_operation_count, mrp_bom.py:349-353.
  test('counts the operations', () => {
    expect(computeOperationCount([])).toBe(0);
    expect(computeOperationCount([1n, 2n, 3n])).toBe(3);
  });
});

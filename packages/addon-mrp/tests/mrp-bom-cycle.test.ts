import { describe, expect, test } from 'bun:test';

import { findBomCycle } from '../index';
import type { BomCycleBom, BomCycleGraph, BomCycleLine } from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_bom.py:144-192 and the cycle
// cases in odoo-old/addons/mrp/tests/test_bom.py:2112-2260.

const line = (productId: bigint, appliesToProductIds?: bigint[]): BomCycleLine => ({
  productId,
  appliesToProductIds,
});

const bom = (
  id: bigint,
  productId: bigint | null,
  lines: BomCycleLine[],
  overrides: Partial<BomCycleBom> = {},
): BomCycleBom => ({
  id,
  active: true,
  productId,
  productVariantIds: productId === null ? [] : [productId],
  lines,
  hasVariantSpecificLines: false,
  ...overrides,
});

const graph = (
  boms: BomCycleBom[],
  bomIdsToCheck: bigint[],
  bomByProduct: [bigint, bigint][] = [],
): BomCycleGraph => ({ boms, bomIdsToCheck, bomByProduct: new Map(bomByProduct) });

describe('findBomCycle', () => {
  test('a finished product used as its own component is a cycle', () => {
    // test_cycle_on_line_creation: finished product is one of the components.
    expect(findBomCycle(graph([bom(1n, 10n, [line(10n)])], [1n]))).toEqual({
      productIds: [10n],
    });
  });

  test('two BOMs that reference each other are a cycle', () => {
    // test_cycle_on_line_creation: bom_1 consumes bom_2's finished product.
    const boms = [bom(1n, 10n, [line(20n)]), bom(2n, 20n, [line(10n)])];
    expect(findBomCycle(graph(boms, [1n], [[20n, 2n]]))).toEqual({
      productIds: [10n, 20n],
    });
  });

  test('an indirect cycle is found through another BOM of the component', () => {
    // test_indirect_cycle_on_bom_creation: A -> D, A -> B, B -> C, new C -> A.
    const boms = [
      bom(11n, 1n, [line(4n)]),
      bom(12n, 1n, [line(2n)]),
      bom(13n, 2n, [line(3n)]),
      bom(14n, 3n, [line(1n)]),
    ];
    const result = findBomCycle(
      graph(
        boms,
        [14n, 11n, 12n],
        [
          [1n, 11n],
          [2n, 13n],
          [3n, 14n],
        ],
      ),
    );
    expect(result).toEqual({ productIds: [1n, 2n, 3n] });
  });

  test('the same BOMs without the closing BOM have no cycle', () => {
    const boms = [bom(11n, 1n, [line(4n)]), bom(12n, 1n, [line(2n)]), bom(13n, 2n, [line(3n)])];
    expect(
      findBomCycle(
        graph(
          boms,
          [11n, 12n],
          [
            [1n, 11n],
            [2n, 13n],
          ],
        ),
      ),
    ).toBeNull();
  });

  test('an archived BOM is not checked', () => {
    // test_cycle_on_bom_unarchive: inactive BOMs are skipped.
    const boms = [bom(1n, 10n, [line(20n)]), bom(2n, 20n, [line(10n)], { active: false })];
    expect(findBomCycle(graph(boms, [1n, 2n]))).toBeNull();
  });

  test('a component without a BOM ends the walk', () => {
    expect(findBomCycle(graph([bom(1n, 10n, [line(30n), line(40n)])], [1n]))).toBeNull();
  });

  test('variant-specific lines are grouped per finished variant', () => {
    // _check_bom_cycle groups the components of each variant before walking.
    const boms = [
      bom(1n, null, [line(10n, [10n]), line(30n, [20n])], {
        productVariantIds: [10n, 20n],
        hasVariantSpecificLines: true,
      }),
    ];
    expect(findBomCycle(graph(boms, [1n]))).toEqual({ productIds: [10n] });
  });

  test('identical component tuples share their finished variants', () => {
    const boms = [
      bom(1n, null, [line(30n)], {
        productVariantIds: [10n, 20n],
        hasVariantSpecificLines: true,
      }),
      bom(2n, 30n, [line(10n)]),
    ];
    expect(findBomCycle(graph(boms, [1n], [[30n, 2n]]))).toEqual({
      productIds: [10n, 20n, 30n],
    });
  });
});

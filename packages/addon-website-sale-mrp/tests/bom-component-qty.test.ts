import { describe, expect, test } from 'bun:test';

import { getBomComponentQty, type UnitOfMeasure } from '../index';
import { DOZEN, UNIT, bom, bomLine } from './fixtures';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/sale_order_line.py:77-98.

const DIGITS = 2;
const KIT = 1n;
const SUB_KIT = 2n;
const A = 10n;
const B = 11n;
const C = 12n;

function productUoms(...ids: readonly bigint[]): Map<bigint, UnitOfMeasure> {
  return new Map(ids.map((id) => [id, UNIT]));
}

describe('getBomComponentQty (sale_order_line.py:77-98)', () => {
  test('flattens a BoM into one entry per component, in the product UoM', () => {
    const kitBom = bom(100n, 1, UNIT, [bomLine(1n, A, 1), bomLine(2n, B, 5), bomLine(3n, C, 1)]);
    const result = getBomComponentQty({
      productId: KIT,
      productUom: UNIT,
      bom: kitBom,
      uomDigits: DIGITS,
      productUomByProduct: productUoms(A, B, C),
    });
    expect(result.get(A)).toEqual({ qty: 1, uomId: UNIT.id });
    expect(result.get(B)).toEqual({ qty: 5, uomId: UNIT.id });
    expect(result.get(C)).toEqual({ qty: 1, uomId: UNIT.id });
    expect(result.size).toBe(3);
  });

  test('aggregates repeated components, converting each line to the stored UoM', () => {
    // First line stores A in Units; the Dozen line is converted (UP rounding).
    const kitBom = bom(100n, 1, UNIT, [bomLine(1n, A, 1), bomLine(2n, A, 2, DOZEN)]);
    const result = getBomComponentQty({
      productId: KIT,
      productUom: UNIT,
      bom: kitBom,
      uomDigits: DIGITS,
      productUomByProduct: productUoms(A),
    });
    // 1 Units + 2 Dozen (24 Units) = 25.
    expect(result.get(A)).toEqual({ qty: 25, uomId: UNIT.id });
  });

  test('the first-seen UoM is the reference for later lines', () => {
    const kitBom = bom(100n, 1, UNIT, [bomLine(1n, A, 1, DOZEN), bomLine(2n, A, 1)]);
    const result = getBomComponentQty({
      productId: KIT,
      productUom: UNIT,
      bom: kitBom,
      uomDigits: DIGITS,
      productUomByProduct: productUoms(A),
    });
    // 1 Dozen = 12 Units, then 1 Unit = 13.
    expect(result.get(A)).toEqual({ qty: 13, uomId: UNIT.id });
  });

  test('one kit unit is first converted to the BoM UoM with HALF-UP rounding', () => {
    // Product in Dozen, BoM in Units: 1 Dozen = 12 Units to explode.
    const kitBom = bom(100n, 1, UNIT, [bomLine(1n, A, 1)]);
    const result = getBomComponentQty({
      productId: KIT,
      productUom: DOZEN,
      bom: kitBom,
      uomDigits: DIGITS,
      productUomByProduct: productUoms(A),
    });
    expect(result.get(A)).toEqual({ qty: 12, uomId: UNIT.id });
  });

  test('explodes nested phantom BoMs before aggregating', () => {
    const subBom = bom(101n, 1, UNIT, [bomLine(3n, A, 3)]);
    const kitBom = bom(100n, 1, UNIT, [bomLine(1n, SUB_KIT, 2)]);
    const result = getBomComponentQty({
      productId: KIT,
      productUom: UNIT,
      bom: kitBom,
      uomDigits: DIGITS,
      productUomByProduct: productUoms(A),
      phantomBomsByProduct: new Map([[SUB_KIT, subBom]]),
    });
    // 2 sub-kits x 3 A = 6 A.
    expect(result.get(A)).toEqual({ qty: 6, uomId: UNIT.id });
  });

  test('keeps the explode rounding: the flattened line is rounded UP', () => {
    const kitBom = bom(100n, 1, UNIT, [bomLine(1n, A, 1.005)]);
    const result = getBomComponentQty({
      productId: KIT,
      productUom: UNIT,
      bom: kitBom,
      uomDigits: DIGITS,
      productUomByProduct: productUoms(A),
    });
    // 1.005 in the line UoM rounds UP to 1.01 at 2 digits (mrp_bom.py:498-500).
    expect(result.get(A)).toEqual({ qty: 1.01, uomId: UNIT.id });
  });

  test('a zero-quantity component is still returned with qty 0', () => {
    const kitBom = bom(100n, 1, UNIT, [bomLine(1n, A, 0)]);
    const result = getBomComponentQty({
      productId: KIT,
      productUom: UNIT,
      bom: kitBom,
      uomDigits: DIGITS,
      productUomByProduct: productUoms(A),
    });
    expect(result.get(A)).toEqual({ qty: 0, uomId: UNIT.id });
  });

  test('a skipped BoM line is not aggregated', () => {
    const kitBom = bom(100n, 1, UNIT, [bomLine(1n, A, 1), bomLine(2n, B, 2)]);
    const result = getBomComponentQty({
      productId: KIT,
      productUom: UNIT,
      bom: kitBom,
      uomDigits: DIGITS,
      productUomByProduct: productUoms(A, B),
      shouldSkipLine: (line) => line.productId === A,
    });
    expect(result.has(A)).toBe(false);
    expect(result.get(B)).toEqual({ qty: 2, uomId: UNIT.id });
  });
});

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_production.py
// _get_moves_raw_values :1454-1473, _get_move_raw_values :1475-1504,
// _get_origin :1506-1511, and odoo-old/addons/mrp/models/mrp_bom.py:455-509
// (explode).
// Odoo cases: test_order.py:96-136 (component quantities scale with the BoM
// batch size), test_order.py:630-653 (quantities are rounded UP).
import { describe, expect, test } from 'bun:test';

import { getMovesRawValues } from '../index';

import { bom, bomLine, dozen, production, unit } from './fixtures';

describe('getMovesRawValues (mrp_production.py:1454-1473)', () => {
  test('component quantities scale with production quantity over BoM batch size', () => {
    // test_order.py:110-135: bom_1 has batch 4 and lines 2 and 4.
    const moves = getMovesRawValues({
      production: production(),
      bom: bom(),
      uom: unit,
      productQty: 3,
      uomDigits: 2,
    });
    expect(moves.map((move) => move.productUomQty)).toEqual([1.5, 3]);
  });

  test('line quantities are rounded UP at the Product Unit precision', () => {
    // test_order.py:647-653: 3/4 * 2.03 = 1.5225 becomes 1.53, not 1.52.
    const moves = getMovesRawValues({
      production: production(),
      bom: bom({ lines: [bomLine({ productQty: 2.03 })] }),
      uom: unit,
      productQty: 3,
      uomDigits: 2,
    });
    expect(moves.map((move) => move.productUomQty)).toEqual([1.53]);
  });

  test('the production UoM is converted to the BoM UoM without rounding', () => {
    // One dozen produced against a BoM in units: factor 12 / 4 = 3.
    const moves = getMovesRawValues({
      production: production(),
      bom: bom(),
      uom: dozen,
      productQty: 1,
      uomDigits: 2,
    });
    expect(moves.map((move) => move.productUomQty)).toEqual([6, 12]);
  });

  test('a generated move carries the production reference fields', () => {
    const [move] = getMovesRawValues({
      production: production(),
      bom: bom(),
      uom: unit,
      productQty: 4,
      uomDigits: 2,
    });
    expect(move).toEqual({
      sequence: 1,
      date: new Date('2026-01-01T08:00:00Z'),
      dateDeadline: new Date('2026-01-01T08:00:00Z'),
      bomLineId: 1n,
      pickingTypeId: 20n,
      productId: 10n,
      productUomQty: 2,
      uomId: 1n,
      locationId: 30n,
      locationDestId: 32n,
      rawMaterialProductionId: 100n,
      productionGroupId: null,
      companyId: 1n,
      operationId: null,
      procureMethod: 'make_to_stock',
      origin: 'MO0001',
      state: 'draft',
      warehouseId: 40n,
      referenceIds: [5n],
      propagateCancel: true,
    });
  });

  test('the move origin is the orderpoint source followed by the MO reference', () => {
    // _get_origin (mrp_production.py:1506-1511).
    const [move] = getMovesRawValues({
      production: production({ origin: 'SO0007', orderpointId: 9n }),
      bom: bom(),
      uom: unit,
      productQty: 4,
      uomDigits: 2,
    });
    expect(move.origin).toBe('SO0007,MO0001');
  });

  test('the line operation is carried to the move', () => {
    const [move] = getMovesRawValues({
      production: production(),
      bom: bom({ lines: [bomLine({ operationId: 77n })] }),
      uom: unit,
      productQty: 4,
      uomDigits: 2,
    });
    expect(move.operationId).toBe(77n);
  });

  test('only consumable lines become moves', () => {
    const moves = getMovesRawValues({
      production: production(),
      bom: bom({
        lines: [
          bomLine({ id: 1n, productType: 'consu' }),
          bomLine({ id: 2n, productType: 'service' }),
        ],
      }),
      uom: unit,
      productQty: 4,
      uomDigits: 2,
    });
    expect(moves.map((move) => move.bomLineId)).toEqual([1n]);
  });

  test('the caller predicate skips lines', () => {
    const moves = getMovesRawValues({
      production: production(),
      bom: bom(),
      uom: unit,
      productQty: 4,
      uomDigits: 2,
      shouldSkipLine: (line) => line.id === 1n,
    });
    expect(moves.map((move) => move.bomLineId)).toEqual([2n]);
  });

  test('a phantom sub-BoM is not ported', () => {
    expect(() =>
      getMovesRawValues({
        production: production(),
        bom: bom({ lines: [bomLine({ childBomId: 60n, childBomType: 'phantom' })] }),
        uom: unit,
        productQty: 4,
        uomDigits: 2,
      }),
    ).toThrow('phantom BoM explosion is not ported');
  });

  test('a zero BoM batch size is a division by zero', () => {
    expect(() =>
      getMovesRawValues({
        production: production(),
        bom: bom({ productQty: 0 }),
        uom: unit,
        productQty: 4,
        uomDigits: 2,
      }),
    ).toThrow('BoM batch size is zero');
  });
});

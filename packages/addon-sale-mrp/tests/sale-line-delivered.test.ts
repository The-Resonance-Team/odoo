import { describe, expect, test } from 'bun:test';

import { prepareKitQtyDelivered } from '../index';
import type {
  KitDeliveredBom,
  KitDeliveredMove,
  KitQtyDeliveredInput,
  KitQuantityLine,
} from '../index';

import { unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/sale_order_line.py:50-68
// (_prepare_qty_delivered). Odoo cases: test_sale_mrp_kit_bom.py:159-203
// (test_qty_delivered_with_bom) and test_sale_mrp_flow.py:473-560
// (test_01_sale_mrp_delivery_kit).

const bom = (overrides: Partial<KitDeliveredBom> = {}): KitDeliveredBom => ({
  id: 5n,
  productId: 100n,
  productTemplateId: 50n,
  type: 'phantom',
  uom: unit,
  productQty: 1,
  ...overrides,
});

const deliveredMove = (
  overrides: Partial<KitDeliveredMove> & Pick<KitDeliveredMove, 'id'>,
): KitDeliveredMove => ({
  bomLineId: 11n,
  picked: true,
  quantity: 0,
  uom: unit,
  productUom: unit,
  productQty: 0,
  moveOrigIds: [],
  state: 'done',
  bomId: 5n,
  locationDestUsage: 'customer',
  date: new Date('2026-01-10T00:00:00Z'),
  location: { usage: 'internal', hasCompany: true },
  locationDest: { usage: 'customer', hasCompany: true },
  originReturnedMoveId: null,
  toRefund: false,
  ...overrides,
});

const kitLine = (
  overrides: Partial<KitQuantityLine> & Pick<KitQuantityLine, 'bomLineId'>,
): KitQuantityLine => ({
  productType: 'consu',
  uom: unit,
  productUom: unit,
  qty: 0,
  originalQty: 1,
  ...overrides,
});

const deliveredInput = (overrides: Partial<KitQtyDeliveredInput> = {}): KitQtyDeliveredInput => ({
  qtyDeliveredMethod: 'stock_move',
  productId: 100n,
  productTemplateId: 50n,
  productUom: unit,
  productUomQty: 10,
  uomDigits: 2,
  moves: [],
  bomById: new Map([[5n, bom()]]),
  findPhantomBom: null,
  explodeLines: () => [],
  baseQty: 0,
  ...overrides,
});

describe('prepareKitQtyDelivered (_prepare_qty_delivered)', () => {
  test('a delivered component gives its kit equivalent (0.086 per kit)', () => {
    const result = prepareKitQtyDelivered(
      deliveredInput({
        moves: [deliveredMove({ id: 1n, quantity: 0.86 })],
        explodeLines: (_bomId, quantity) => [
          kitLine({ bomLineId: 11n, qty: quantity * 0.086, originalQty: quantity }),
        ],
      }),
    );
    expect(result).toBe(10);
  });

  test('a partial kit delivery floors to whole kits', () => {
    const result = prepareKitQtyDelivered(
      deliveredInput({
        moves: [deliveredMove({ id: 1n, quantity: 0.43 })],
        explodeLines: (_bomId, quantity) => [
          kitLine({ bomLineId: 11n, qty: quantity * 0.086, originalQty: quantity }),
        ],
      }),
    );
    expect(result).toBe(5);
  });

  test('the super() quantity is kept when the line has no kit moves', () => {
    expect(
      prepareKitQtyDelivered(deliveredInput({ moves: [], findPhantomBom: null, baseQty: 7 })),
    ).toBe(7);
    expect(
      prepareKitQtyDelivered(deliveredInput({ qtyDeliveredMethod: 'manual', baseQty: 7 })),
    ).toBe(7);
  });

  test('without a relevant BoM, kit moves are all-or-nothing', () => {
    const normalBom = new Map([[5n, bom({ type: 'normal' })]]);
    expect(
      prepareKitQtyDelivered(
        deliveredInput({
          bomById: normalBom,
          moves: [deliveredMove({ id: 1n }), deliveredMove({ id: 2n })],
        }),
      ),
    ).toBe(10);
    expect(
      prepareKitQtyDelivered(
        deliveredInput({
          bomById: normalBom,
          moves: [
            deliveredMove({ id: 1n }),
            deliveredMove({ id: 2n, locationDestUsage: 'internal' }),
          ],
        }),
      ),
    ).toBe(0);
  });

  test('moves after the accrual entry date are ignored', () => {
    const input = {
      moves: [deliveredMove({ id: 1n, quantity: 0.86 })],
      explodeLines: (_bomId: bigint, quantity: number) => [
        kitLine({ bomLineId: 11n, qty: quantity * 0.086, originalQty: quantity }),
      ],
      accrualEntryDate: new Date('2026-01-05T00:00:00Z'),
    };
    expect(prepareKitQtyDelivered(deliveredInput(input))).toBe(0);
    expect(
      prepareKitQtyDelivered(
        deliveredInput({
          ...input,
          moves: [
            deliveredMove({ id: 1n, quantity: 0.86, date: new Date('2026-01-01T00:00:00Z') }),
          ],
        }),
      ),
    ).toBe(10);
  });

  test('a template BoM matches when the BoM has no product', () => {
    let explodedBomId: bigint | null = null;
    const result = prepareKitQtyDelivered(
      deliveredInput({
        bomById: new Map([
          [5n, bom({ id: 5n, productId: null, productTemplateId: 50n })],
          [6n, bom({ id: 6n, productId: 100n })],
        ]),
        findPhantomBom: bom({ id: 6n, productQty: 2 }),
        moves: [deliveredMove({ id: 1n, quantity: 10 })],
        explodeLines: (bomId, quantity) => {
          explodedBomId = bomId;
          return [kitLine({ bomLineId: 11n, qty: quantity, originalQty: quantity })];
        },
      }),
    );
    expect(explodedBomId).toBe(5n);
    expect(result).toBe(10);
  });

  test('a cancelled move does not make the line a kit line', () => {
    expect(
      prepareKitQtyDelivered(
        deliveredInput({
          moves: [deliveredMove({ id: 1n, state: 'cancel' })],
          baseQty: 3,
        }),
      ),
    ).toBe(3);
  });
});

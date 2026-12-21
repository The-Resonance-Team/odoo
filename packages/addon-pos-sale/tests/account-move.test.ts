// Odoo 20 source: odoo-old/addons/pos_sale/models/account_move.py:7-34 and
// account_move_line.py:8-52, plus tests/test_pos_sale_flow.py cases cited.
import { describe, expect, test } from 'bun:test';

import {
  getDownpaymentLines,
  isDownpaymentMove,
  planReflectCancelledSaleLineNames,
  reflectCancelledSaleLineName,
} from '../index';

import type { DownpaymentCheckRecord, DownpaymentWorld } from '../index';

describe('reflectCancelledSaleLineName (reflect_cancelled_sol, account_move.py:7-16)', () => {
  test('cancelling adds the marker', () => {
    expect(reflectCancelledSaleLineName('Down payment', true)).toBe('Down payment (Cancelled)');
  });

  test('posting removes every marker', () => {
    expect(reflectCancelledSaleLineName('Down payment (Cancelled)', false)).toBe('Down payment');
    expect(reflectCancelledSaleLineName('A (Cancelled) B (Cancelled)', false)).toBe('A B');
  });

  test('an already marked name is not marked twice', () => {
    expect(reflectCancelledSaleLineName('Down payment (Cancelled)', true)).toBe(
      'Down payment (Cancelled)',
    );
  });
});

describe('planReflectCancelledSaleLineNames (reflect_cancelled_sol, :7-16)', () => {
  test('without the POS user group nothing is written', () => {
    expect(
      planReflectCancelledSaleLineNames({
        isCancelled: true,
        hasPosUserGroup: false,
        posLines: [{ saleOrderLineId: 5, saleOrderLineName: 'DP' }],
      }),
    ).toEqual([]);
  });

  test('duplicate POS lines of one sale line write it once', () => {
    expect(
      planReflectCancelledSaleLineNames({
        isCancelled: true,
        hasPosUserGroup: true,
        posLines: [
          { saleOrderLineId: 5, saleOrderLineName: 'DP' },
          { saleOrderLineId: 5, saleOrderLineName: 'DP' },
        ],
      }),
    ).toEqual([{ saleOrderLineId: 5, name: 'DP (Cancelled)' }]);
  });

  test('posting removes the marker', () => {
    expect(
      planReflectCancelledSaleLineNames({
        isCancelled: false,
        hasPosUserGroup: true,
        posLines: [{ saleOrderLineId: 5, saleOrderLineName: 'DP (Cancelled)' }],
      }),
    ).toEqual([{ saleOrderLineId: 5, name: 'DP' }]);
  });
});

describe('isDownpaymentMove (_is_downpayment, account_move.py:28-34)', () => {
  test('with sale line ids the sale super decides', () => {
    expect(
      isDownpaymentMove({
        hasSaleLineIds: true,
        superIsDownpayment: false,
        baseLineComputationKeys: ['down_payment'],
      }),
    ).toBe(false);
  });

  test('every base line must carry the down_payment computation key', () => {
    expect(
      isDownpaymentMove({
        hasSaleLineIds: false,
        superIsDownpayment: false,
        baseLineComputationKeys: ['down_payment', 'tax,down_payment'],
      }),
    ).toBe(true);
  });

  test('one other computation key is enough to fail', () => {
    expect(
      isDownpaymentMove({
        hasSaleLineIds: false,
        superIsDownpayment: false,
        baseLineComputationKeys: ['down_payment', 'tax'],
      }),
    ).toBe(false);
  });

  test('no base line is false', () => {
    expect(
      isDownpaymentMove({
        hasSaleLineIds: false,
        superIsDownpayment: false,
        baseLineComputationKeys: [],
      }),
    ).toBe(false);
  });
});

function world(overrides: Partial<DownpaymentWorld> = {}): DownpaymentWorld {
  return {
    hasPosLineAccess: true,
    invoiceLines: [],
    saleLines: [],
    saleOrders: [],
    posLines: [],
    moves: [],
    moveInvoiceLineIds: new Map(),
    superLineIds: [],
    ...overrides,
  };
}

const record = (overrides: Partial<DownpaymentCheckRecord> = {}): DownpaymentCheckRecord => ({
  id: 900,
  debit: 30,
  taxIds: [1],
  rounding: 0.01,
  saleLineIds: [],
  moveId: 600,
  ...overrides,
});

describe('getDownpaymentLines (_get_downpayment_lines, account_move_line.py:8-52)', () => {
  test('without read access to pos.order.line only the super lines are returned', () => {
    expect(
      getDownpaymentLines([record()], world({ hasPosLineAccess: false, superLineIds: [999] })),
    ).toEqual([999]);
  });

  test('a sale line record matches the down payment move lines by credit and tax ids', () => {
    expect(
      getDownpaymentLines(
        [record({ saleLineIds: [10], taxIds: [2, 1] })],
        world({
          invoiceLines: [{ id: 1000, credit: 30, taxIds: [1, 2] }],
          saleLines: [{ id: 10, isDownpayment: true, posOrderLineIds: [100] }],
          posLines: [{ id: 100, orderAccountMoveId: 500 }],
          moves: [{ id: 500, isDownpayment: true, invoiceLineIds: [1000], posOrderLineIds: [] }],
        }),
      ),
    ).toEqual([1000]);
  });

  test('a different credit amount does not match', () => {
    expect(
      getDownpaymentLines(
        [record({ saleLineIds: [10] })],
        world({
          invoiceLines: [{ id: 1000, credit: 20, taxIds: [1] }],
          saleLines: [{ id: 10, isDownpayment: true, posOrderLineIds: [100] }],
          posLines: [{ id: 100, orderAccountMoveId: 500 }],
          moves: [{ id: 500, isDownpayment: true, invoiceLineIds: [1000], posOrderLineIds: [] }],
        }),
      ),
    ).toEqual([]);
  });

  test('a POS order line move matches through its origin sale orders down payment moves', () => {
    expect(
      getDownpaymentLines(
        [record({ id: 1002, moveId: 600 })],
        world({
          invoiceLines: [
            { id: 1002, credit: 30, taxIds: [1] },
            { id: 1001, credit: 30, taxIds: [1] },
          ],
          posLines: [
            { id: 200, saleOrderOriginId: 20, orderAccountMoveId: 600 },
            { id: 201, saleOrderOriginId: 20, orderAccountMoveId: 501 },
          ],
          saleOrders: [{ id: 20, posOrderLineIds: [200, 201] }],
          moves: [
            { id: 600, isDownpayment: false, invoiceLineIds: [1002], posOrderLineIds: [200] },
            { id: 501, isDownpayment: true, invoiceLineIds: [1001], posOrderLineIds: [] },
          ],
        }),
      ),
    ).toEqual([1001]);
  });

  test('only down payment candidate moves are matched', () => {
    expect(
      getDownpaymentLines(
        [record({ id: 1002, moveId: 600 })],
        world({
          invoiceLines: [{ id: 1001, credit: 30, taxIds: [1] }],
          posLines: [
            { id: 200, saleOrderOriginId: 20, orderAccountMoveId: 600 },
            { id: 201, saleOrderOriginId: 20, orderAccountMoveId: 501 },
          ],
          saleOrders: [{ id: 20, posOrderLineIds: [200, 201] }],
          moves: [
            { id: 600, isDownpayment: false, invoiceLineIds: [], posOrderLineIds: [200] },
            { id: 501, isDownpayment: false, invoiceLineIds: [1001], posOrderLineIds: [] },
          ],
        }),
      ),
    ).toEqual([]);
  });

  test('several matches are paired by sorted id with the move own invoice lines', () => {
    const base = {
      invoiceLines: [
        { id: 1003, credit: 30, taxIds: [1] },
        { id: 1002, credit: 30, taxIds: [1] },
        { id: 1005, credit: 30, taxIds: [1] },
        { id: 1004, credit: 30, taxIds: [1] },
      ],
      posLines: [
        { id: 200, saleOrderOriginId: 20, orderAccountMoveId: 600 },
        { id: 201, saleOrderOriginId: 20, orderAccountMoveId: 501 },
      ],
      saleOrders: [{ id: 20, posOrderLineIds: [200, 201] }],
      moves: [
        { id: 600, isDownpayment: false, invoiceLineIds: [1002, 1003], posOrderLineIds: [200] },
        { id: 501, isDownpayment: true, invoiceLineIds: [1004, 1005], posOrderLineIds: [] },
      ],
      moveInvoiceLineIds: new Map([[600, [1003, 1002]]]),
    };
    expect(
      getDownpaymentLines(
        [record({ id: 1002, moveId: 600 }), record({ id: 1003, moveId: 600 })],
        world(base),
      ),
    ).toEqual([1004, 1005]);
  });

  test('the super lines are unioned last without duplicates', () => {
    expect(
      getDownpaymentLines(
        [record({ saleLineIds: [10] })],
        world({
          invoiceLines: [{ id: 1000, credit: 30, taxIds: [1] }],
          saleLines: [{ id: 10, isDownpayment: true, posOrderLineIds: [100] }],
          posLines: [{ id: 100, orderAccountMoveId: 500 }],
          moves: [{ id: 500, isDownpayment: true, invoiceLineIds: [1000], posOrderLineIds: [] }],
          superLineIds: [1000, 999],
        }),
      ),
    ).toEqual([1000, 999]);
  });
});

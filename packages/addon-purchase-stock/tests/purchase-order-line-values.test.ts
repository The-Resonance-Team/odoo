// Odoo 20 source: odoo-old/addons/purchase_stock/models/purchase_order_line.py
// (:302-307, :354-369, :371-401, :418-451). test_create_picking.py and
// test_reordering_rule.py cover the reordering and bill paths; the cases here
// are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  adjustDatePlannedForGroupRfq,
  checkOrderpointPickingType,
  computeAccountMoveLineBalance,
  selectCandidateLine,
} from '../index';

import type { CandidateLine, CandidateProduct } from '../index';

const date = (iso: string): Date => new Date(iso);

describe('checkOrderpointPickingType (_check_orderpoint_picking_type, purchase_order_line.py:302-307)', () => {
  test('no warehouse or no location warehouse is consistent', () => {
    expect(
      checkOrderpointPickingType({
        warehouseViewLocationParentPath: null,
        destinationLocationParentPath: '1/2/3',
        destinationWarehouseId: 2n,
      }),
    ).toBe(true);
    expect(
      checkOrderpointPickingType({
        warehouseViewLocationParentPath: '1/2',
        destinationLocationParentPath: '1/2/3',
        destinationWarehouseId: null,
      }),
    ).toBe(true);
  });

  test('the warehouse location must contain the destination', () => {
    expect(
      checkOrderpointPickingType({
        warehouseViewLocationParentPath: '1/2',
        destinationLocationParentPath: '1/2/3',
        destinationWarehouseId: 2n,
      }),
    ).toBe(true);
    expect(
      checkOrderpointPickingType({
        warehouseViewLocationParentPath: '1/5',
        destinationLocationParentPath: '1/2/3',
        destinationWarehouseId: 2n,
      }),
    ).toBe(false);
  });
});

describe('computeAccountMoveLineBalance (_prepare_account_move_line, purchase_order_line.py:354-369)', () => {
  const tax = {
    id: 1,
    sequence: 1,
    amount: 10,
    amountType: 'percent' as const,
    includeBaseAmount: false,
    repartitionLines: [
      {
        id: 1,
        factorPercent: 100,
        repartitionType: 'base' as const,
        documentType: 'invoice' as const,
      },
      {
        id: 2,
        factorPercent: 100,
        repartitionType: 'tax' as const,
        documentType: 'invoice' as const,
        accountId: 'tax-account',
      },
    ],
  };

  test('an existing balance is kept', () => {
    expect(
      computeAccountMoveLineBalance({
        hasBalance: true,
        currentBalance: 42,
        priceUnitDiscounted: 100,
        qtyToInvoice: 1,
        taxIds: [],
        currencyRounding: 0.01,
      }),
    ).toBe(42);
  });

  test('without balance the untaxed total is used', () => {
    expect(
      computeAccountMoveLineBalance({
        hasBalance: false,
        currentBalance: 0,
        priceUnitDiscounted: 100,
        qtyToInvoice: 2,
        taxIds: [tax],
        currencyRounding: 0.01,
      }),
    ).toBe(200);
  });

  test('the total is converted to the company currency', () => {
    expect(
      computeAccountMoveLineBalance({
        hasBalance: false,
        currentBalance: 0,
        priceUnitDiscounted: 100,
        qtyToInvoice: 1,
        taxIds: [],
        currencyRounding: 0.01,
        convertToCompanyCurrency: (amount) => amount * 0.5,
      }),
    ).toBe(50);
  });
});

describe('adjustDatePlannedForGroupRfq (_prepare_purchase_order_line_from_procurement, purchase_order_line.py:371-401)', () => {
  test('a partner not grouping weekly keeps the dates', () => {
    const result = adjustDatePlannedForGroupRfq({
      groupRfq: 'day',
      groupOn: '1',
      datePlanned: date('2026-01-07T10:00:00Z'),
      orderDatePlanned: null,
      dateOrder: date('2026-01-01T10:00:00Z'),
    });
    expect(result).toEqual({
      datePlanned: date('2026-01-07T10:00:00Z'),
      dateOrder: date('2026-01-01T10:00:00Z'),
      deltaDays: 0,
    });
  });

  test('a weekly grouping on a weekday shifts the planned date', () => {
    // test_purchase_lead_time.py:152 sets group_rfq = 'week'.
    const result = adjustDatePlannedForGroupRfq({
      groupRfq: 'week',
      groupOn: '1',
      datePlanned: date('2026-01-07T10:00:00Z'),
      orderDatePlanned: null,
      dateOrder: date('2026-01-01T10:00:00Z'),
    });
    expect(result.deltaDays).toBe(5);
    expect(result.datePlanned).toEqual(date('2026-01-12T10:00:00Z'));
    expect(result.dateOrder).toEqual(date('2026-01-06T10:00:00Z'));
  });

  test('the order date only shifts when the order planned date is after the shift', () => {
    const result = adjustDatePlannedForGroupRfq({
      groupRfq: 'week',
      groupOn: '1',
      datePlanned: date('2026-01-07T10:00:00Z'),
      orderDatePlanned: date('2026-01-01T10:00:00Z'),
      dateOrder: date('2026-01-01T10:00:00Z'),
    });
    expect(result.dateOrder).toEqual(date('2026-01-01T10:00:00Z'));
  });
});

describe('selectCandidateLine (_find_candidate, purchase_order_line.py:418-451)', () => {
  const product: CandidateProduct = {
    displayName: 'Desk',
    descriptionPurchase: 'Wooden',
    nameInPartnerLang: 'Desk',
    superUserName: 'DESK',
  };
  const line = (overrides: Partial<CandidateLine> = {}): CandidateLine => ({
    id: 1n,
    propagateCancel: true,
    orderpointId: null,
    uomId: 10n,
    label: 'Desk',
    name: 'Desk',
    ...overrides,
  });
  const values = (overrides: Partial<Parameters<typeof selectCandidateLine>[1]> = {}) => ({
    propagateCancel: true,
    orderpointId: null,
    moveDestIds: [],
    forceUom: false,
    productUomId: 10n,
    productDescriptionVariants: null,
    ...overrides,
  });

  test('the propagate-cancel flag must match', () => {
    expect(selectCandidateLine([line()], values(), product, false)).toEqual(line());
    expect(
      selectCandidateLine([line({ propagateCancel: false })], values(), product, false),
    ).toBeNull();
  });

  test('a reordering rule restricts to that rule or no rule', () => {
    const candidates = [line({ id: 1n, orderpointId: 5n }), line({ id: 2n, orderpointId: null })];
    // The line without a rule sorts first, as Odoo's empty recordset does.
    expect(selectCandidateLine(candidates, values({ orderpointId: 5n }), product, false)?.id).toBe(
      2n,
    );
    expect(
      selectCandidateLine(
        [line({ id: 1n, orderpointId: 6n })],
        values({ orderpointId: 5n }),
        product,
        false,
      ),
    ).toBeNull();
    // With destination moves the rule does not restrict.
    expect(
      selectCandidateLine(
        [line({ id: 1n, orderpointId: 6n })],
        values({ orderpointId: 5n, moveDestIds: [9n] }),
        product,
        false,
      )?.id,
    ).toBe(1n);
  });

  test('a forced UoM must match the product UoM', () => {
    expect(
      selectCandidateLine([line({ uomId: 20n })], values({ forceUom: true }), product, false),
    ).toBeNull();
    expect(
      selectCandidateLine([line({ uomId: 20n })], values({ forceUom: false }), product, false)?.id,
    ).toBe(1n);
  });

  test('a variant description matches the label or the name', () => {
    const described = line({ label: 'Desk\nWooden\nRed', name: 'Desk\nWooden' });
    expect(
      selectCandidateLine(
        [described],
        values({ productDescriptionVariants: 'Red' }),
        product,
        false,
      )?.id,
    ).toBe(1n);
    expect(
      selectCandidateLine(
        [line({ label: 'Other', name: 'Desk\nWooden' })],
        values({ productDescriptionVariants: 'Desk' }),
        product,
        false,
      )?.id,
    ).toBe(1n);
    expect(
      selectCandidateLine(
        [line({ label: 'Other', name: 'Other' })],
        values({ productDescriptionVariants: 'Red' }),
        product,
        false,
      ),
    ).toBeNull();
  });

  test('the lowest reordering rule wins, empty first', () => {
    const candidates = [
      line({ id: 3n, orderpointId: 7n }),
      line({ id: 2n, orderpointId: null }),
      line({ id: 1n, orderpointId: 5n }),
    ];
    expect(selectCandidateLine(candidates, values(), product, false)?.id).toBe(2n);
  });
});

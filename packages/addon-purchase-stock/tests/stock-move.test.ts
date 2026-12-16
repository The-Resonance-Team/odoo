// Odoo 20 source: odoo-old/addons/purchase_stock/models/stock_move.py
// (:31-184). test_create_picking.py (:725-736, :896-925) and
// test_purchase_order.py (:568-597) cover the synch and split paths; the rest
// are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  buildSynchOrderLineValues,
  computeDescriptionPicking,
  computeOriginCompanyId,
  computePackagingUomId,
  prepareMoveSplitVals,
  shouldComputePartnerId,
  shouldIgnorePolPrice,
} from '../index';

import type { SynchMoveFacts } from '../index';

describe('computeOriginCompanyId (_compute_origin_company_id, stock_move.py:31-36)', () => {
  test('a purchase line of another company wins', () => {
    expect(computeOriginCompanyId({ companyId: 1n, purchaseLineCompanyId: 2n })).toBe(2n);
  });

  test('the same company or no line keeps the move company', () => {
    expect(computeOriginCompanyId({ companyId: 1n, purchaseLineCompanyId: 1n })).toBe(1n);
    expect(computeOriginCompanyId({ companyId: 1n, purchaseLineCompanyId: null })).toBe(1n);
  });
});

describe('computePackagingUomId (_compute_packaging_uom_id, stock_move.py:38-42)', () => {
  test('a purchase line gives its UoM', () => {
    expect(computePackagingUomId({ currentUomId: 1n, purchaseLineUomId: 2n })).toBe(2n);
  });

  test('without a line the current UoM is kept', () => {
    expect(computePackagingUomId({ currentUomId: 1n, purchaseLineUomId: null })).toBe(1n);
  });
});

describe('shouldComputePartnerId (_compute_partner_id, stock_move.py:44-48)', () => {
  test('dropshipped moves keep their partner', () => {
    expect(shouldComputePartnerId(true)).toBe(false);
    expect(shouldComputePartnerId(false)).toBe(true);
  });
});

describe('computeDescriptionPicking (_compute_description_picking, stock_move.py:50-65)', () => {
  const base = {
    hasPurchaseLine: true,
    descriptionPickingManual: false,
    currentDescription: '',
    seller: null,
    hasReceiptDescription: false,
    noVariantAttributes: [],
  };

  test('a move without purchase line or with a manual description is untouched', () => {
    expect(
      computeDescriptionPicking({ ...base, hasPurchaseLine: false, currentDescription: 'X' }),
    ).toBe('X');
    expect(
      computeDescriptionPicking({
        ...base,
        descriptionPickingManual: true,
        currentDescription: 'X',
      }),
    ).toBe('X');
  });

  test('the vendor reference comes from the seller', () => {
    expect(
      computeDescriptionPicking({
        ...base,
        seller: { productCode: 'P1', productName: 'Desk' },
      }),
    ).toBe('[P1] Desk');
  });

  test('a vendor reference already in the description is not repeated', () => {
    expect(
      computeDescriptionPicking({
        ...base,
        currentDescription: 'Receipt [P1] Desk',
        seller: { productCode: 'P1', productName: 'Desk' },
      }),
    ).toBe('Receipt [P1] Desk');
  });

  test('no-variant attributes only appear with a receipt description', () => {
    const attributes = [{ attributeName: 'Color', valueName: 'Red' }];
    expect(
      computeDescriptionPicking({
        ...base,
        hasReceiptDescription: true,
        noVariantAttributes: attributes,
      }),
    ).toBe('Color: Red');
    expect(computeDescriptionPicking({ ...base, noVariantAttributes: attributes })).toBe('');
  });
});

describe('buildSynchOrderLineValues (_action_synch_order, stock_move.py:76-108)', () => {
  const move = (overrides: Partial<SynchMoveFacts> = {}): SynchMoveFacts => ({
    pickingPurchaseId: 1n,
    returnPurchaseId: null,
    locationUsage: 'supplier',
    locationDestUsage: 'internal',
    toRefund: false,
    purchaseLineId: null,
    picked: true,
    quantity: 5,
    productId: 10n,
    uomId: 20n,
    orderId: 1n,
    purchaseMethod: 'receive',
    existingLineId: null,
    ...overrides,
  });

  test('a move without purchase order, from stock, with a line or unpicked is skipped', () => {
    expect(buildSynchOrderLineValues(move({ pickingPurchaseId: null }), 1n)).toEqual({
      action: 'skip',
    });
    expect(buildSynchOrderLineValues(move({ locationUsage: 'internal' }), 1n)).toEqual({
      action: 'skip',
    });
    expect(buildSynchOrderLineValues(move({ purchaseLineId: 2n }), 1n)).toEqual({ action: 'skip' });
    expect(buildSynchOrderLineValues(move({ picked: false }), 1n)).toEqual({ action: 'skip' });
  });

  test('an existing line of the product is linked', () => {
    expect(buildSynchOrderLineValues(move({ existingLineId: 9n }), 1n)).toEqual({
      action: 'link',
      lineId: 9n,
    });
  });

  test('a new line carries the moved quantity', () => {
    expect(buildSynchOrderLineValues(move(), 7n)).toEqual({
      action: 'create',
      values: {
        moveIds: [7n],
        orderId: 1n,
        productId: 10n,
        productQty: 0,
        uomId: 20n,
        qtyReceived: 5,
      },
    });
  });

  test('an outgoing move has a negative received quantity and an ordered-policy product no price', () => {
    expect(
      buildSynchOrderLineValues(
        move({
          locationUsage: 'transit',
          locationDestUsage: 'supplier',
          purchaseMethod: 'purchase',
        }),
        7n,
      ),
    ).toEqual({
      action: 'create',
      values: {
        moveIds: [7n],
        orderId: 1n,
        productId: 10n,
        productQty: 0,
        uomId: 20n,
        qtyReceived: -5,
        priceUnit: 0,
      },
    });
  });

  test('a return to the supplier only counts as receipt origin when refunded', () => {
    expect(
      buildSynchOrderLineValues(
        move({ locationUsage: 'internal', locationDestUsage: 'supplier', toRefund: false }),
        1n,
      ),
    ).toEqual({ action: 'skip' });
    expect(
      buildSynchOrderLineValues(
        move({ locationUsage: 'internal', locationDestUsage: 'supplier', toRefund: true }),
        1n,
      ).action,
    ).toBe('create');
  });
});

describe('shouldIgnorePolPrice (_should_ignore_pol_price, stock_move.py:110-112)', () => {
  test('a returned move, no line or no product ignores the PO price', () => {
    expect(
      shouldIgnorePolPrice({
        hasOriginReturnedMove: true,
        hasPurchaseLine: true,
        hasProduct: true,
      }),
    ).toBe(true);
    expect(
      shouldIgnorePolPrice({
        hasOriginReturnedMove: false,
        hasPurchaseLine: false,
        hasProduct: true,
      }),
    ).toBe(true);
    expect(
      shouldIgnorePolPrice({
        hasOriginReturnedMove: false,
        hasPurchaseLine: true,
        hasProduct: false,
      }),
    ).toBe(true);
    expect(
      shouldIgnorePolPrice({
        hasOriginReturnedMove: false,
        hasPurchaseLine: true,
        hasProduct: true,
      }),
    ).toBe(false);
  });
});

describe('prepareMoveSplitVals (_prepare_move_split_vals, stock_move.py:114-120)', () => {
  test('a make-to-order move keeps its created lines', () => {
    expect(
      prepareMoveSplitVals({
        procureMethod: 'make_to_order',
        createdPurchaseLineIds: [1n, 2n],
        purchaseLineId: 3n,
      }),
    ).toEqual({ createdPurchaseLineIds: [1n, 2n], purchaseLineId: 3n });
  });

  test('other moves only keep the purchase line', () => {
    expect(
      prepareMoveSplitVals({
        procureMethod: 'make_to_stock',
        createdPurchaseLineIds: [1n],
        purchaseLineId: 3n,
      }),
    ).toEqual({ createdPurchaseLineIds: null, purchaseLineId: 3n });
  });
});

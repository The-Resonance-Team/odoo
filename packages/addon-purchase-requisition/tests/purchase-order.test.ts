// Odoo 20 source: odoo-old/addons/purchase_requisition/models/purchase.py:7-101.
import { describe, expect, test } from 'bun:test';

import {
  appendRequisitionGroupedMatchField,
  appendRequisitionOrigin,
  computeRequisitionProductName,
  computeRequisitionPurchaseDateOrder,
  computeRequisitionPurchaseLineProductQty,
  planRequisitionPurchaseOrderLines,
  shouldCreateRequisitionPurchaseOrderLines,
} from '../index';

const sourceLine = (overrides = {}) => ({
  displayType: null,
  lineName: null,
  productDisplayName: 'Desk',
  productDescriptionPurchase: null,
  productDescriptionVariants: null,
  sequence: 1,
  productId: 100,
  uomId: 5,
  productQty: 3,
  priceUnit: 20,
  supplierTaxIds: [],
  analyticDistribution: null,
  ...overrides,
});

const plan = (overrides = {}) =>
  planRequisitionPurchaseOrderLines({
    requisitionType: 'purchase_template',
    orderState: 'draft',
    dateStart: null,
    now: '2026-01-05 10:00:00',
    lines: [sourceLine()],
    ...overrides,
  });

describe('appendRequisitionOrigin (_onchange_requisition_id origin)', () => {
  test('an empty origin becomes the agreement name', () => {
    expect(appendRequisitionOrigin(null, 'AGR/001')).toBe('AGR/001');
    expect(appendRequisitionOrigin('', 'AGR/001')).toBe('AGR/001');
  });

  test('an existing origin gets the name appended', () => {
    expect(appendRequisitionOrigin('PO/001', 'AGR/001')).toBe('PO/001, AGR/001');
  });

  test('a name already present as a segment is not appended twice', () => {
    expect(appendRequisitionOrigin('PO/001, AGR/001', 'AGR/001')).toBe('PO/001, AGR/001');
  });

  test('a substring inside another segment is not a segment', () => {
    expect(appendRequisitionOrigin('PO/001, AGR/0010', 'AGR/001')).toBe(
      'PO/001, AGR/0010, AGR/001',
    );
  });

  test('a missing name keeps the origin', () => {
    expect(appendRequisitionOrigin('PO/001', null)).toBe('PO/001');
    expect(appendRequisitionOrigin(null, null)).toBeNull();
  });
});

describe('computeRequisitionPurchaseDateOrder (_onchange_requisition_id date)', () => {
  test('a later start date replaces now', () => {
    expect(computeRequisitionPurchaseDateOrder('2026-01-05 10:00:00', '2026-01-10')).toBe(
      '2026-01-10 00:00:00',
    );
  });

  test('an earlier start date keeps now', () => {
    expect(computeRequisitionPurchaseDateOrder('2026-01-05 10:00:00', '2026-01-01')).toBe(
      '2026-01-05 10:00:00',
    );
  });

  test('no start date keeps now', () => {
    expect(computeRequisitionPurchaseDateOrder('2026-01-05 10:00:00', null)).toBe(
      '2026-01-05 10:00:00',
    );
  });

  test('a datetime start date keeps its time', () => {
    expect(computeRequisitionPurchaseDateOrder('2026-01-05 10:00:00', '2026-01-10 08:30:00')).toBe(
      '2026-01-10 08:30:00',
    );
  });
});

describe('the purchase line creation decisions', () => {
  test('only a draft order creates lines', () => {
    expect(shouldCreateRequisitionPurchaseOrderLines('draft')).toBe(true);
    expect(shouldCreateRequisitionPurchaseOrderLines('sent')).toBe(false);
    expect(shouldCreateRequisitionPurchaseOrderLines('purchase')).toBe(false);
  });

  test('the product name gets the purchase description', () => {
    expect(
      computeRequisitionProductName({
        productDisplayName: 'Desk',
        productDescriptionPurchase: 'Solid wood',
      }),
    ).toBe('Desk\nSolid wood');
    expect(computeRequisitionProductName({ productDisplayName: 'Desk' })).toBe('Desk');
  });

  test('a blanket order copies no quantity, a purchase template copies it', () => {
    expect(computeRequisitionPurchaseLineProductQty('blanket_order', 5)).toBe(0);
    expect(computeRequisitionPurchaseLineProductQty('purchase_template', 5)).toBe(5);
  });

  test('_prepare_grouped_data appends the agreement id as a match field', () => {
    expect(appendRequisitionGroupedMatchField(['partner', 'company'], 7)).toEqual([
      'partner',
      'company',
      7,
    ]);
    expect(appendRequisitionGroupedMatchField([], null)).toEqual([null]);
  });
});

describe('planRequisitionPurchaseOrderLines (_onchange_requisition_id lines)', () => {
  test('a non-draft order keeps its lines', () => {
    expect(plan({ orderState: 'sent' })).toEqual([]);
  });

  test('a display line keeps the agreement line name', () => {
    expect(
      plan({
        lines: [sourceLine({ displayType: 'line_note', lineName: 'A note' })],
      }),
    ).toEqual([{ kind: 'display', displayType: 'line_note', name: 'A note', sequence: 1 }]);
  });

  test('a template product line copies quantity, price, taxes, date and description', () => {
    expect(
      plan({
        dateStart: '2026-01-10',
        fiscalPosition: { id: 1, taxMap: new Map([[1, [3]]]) },
        lines: [
          sourceLine({
            productDisplayName: 'Desk',
            productDescriptionPurchase: 'Solid wood',
            productDescriptionVariants: 'Black',
            productQty: 3,
            priceUnit: 20,
            supplierTaxIds: [1],
            analyticDistribution: { '7': 100 },
          }),
        ],
      }),
    ).toEqual([
      {
        kind: 'product',
        name: 'Desk\nSolid wood\nBlack',
        productId: 100,
        uomId: 5,
        productQty: 3,
        priceUnit: 20,
        taxIds: [3],
        datePlanned: '2026-01-10 00:00:00',
        analyticDistribution: { '7': 100 },
        sequence: 1,
      },
    ]);
  });

  test('a blanket order product line has no quantity', () => {
    const [line] = plan({ requisitionType: 'blanket_order' });
    expect(line.kind).toBe('product');
    if (line.kind === 'product') expect(line.productQty).toBe(0);
  });

  test('a tax restricted to another fiscal position is dropped', () => {
    const [line] = plan({
      fiscalPosition: { id: 1, taxMap: new Map() },
      taxes: [{ id: 2, fiscalPositionIds: [9] }],
      lines: [sourceLine({ supplierTaxIds: [2] })],
    });
    expect(line.kind).toBe('product');
    if (line.kind === 'product') expect(line.taxIds).toEqual([]);
  });

  test('a past start date keeps now', () => {
    const [line] = plan({ dateStart: '2026-01-01' });
    expect(line.kind).toBe('product');
    if (line.kind === 'product') expect(line.datePlanned).toBe('2026-01-05 10:00:00');
  });
});

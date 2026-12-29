// Odoo 20 source: odoo-old/addons/purchase_requisition_stock/models/
//   purchase_requisition.py (:9-13, :28-31)
//   purchase.py (:10-14)
//   stock.py (:10-19, :21-28, :30-33, :42-48)
// The Odoo addon tests (tests/test_purchase_requisition_stock.py) are
// procurement/ORM integration scenarios; the cases here are derived from the
// cited source lines for the pure decisions this module ports.
import { describe, expect, test } from 'bun:test';

import {
  addRequisitionToPoDomain,
  applyRequisitionOnchange,
  EXCLUDED_REQUISITION_STATES,
  getSupplierRequisitionId,
  needsWarehouseRedirectWarning,
  preparePurchaseOrderRequisitionValues,
  prepareRequisitionLineMoveDestIds,
  selectDefaultPickingTypeId,
  selectUpstreamRequisitionDocuments,
} from '../index';

describe('selectDefaultPickingTypeId (_default_picking_type_id, purchase_requisition.py:9-13)', () => {
  test('picks the first incoming picking type for the company warehouse', () => {
    expect(
      selectDefaultPickingTypeId({
        companyId: 1n,
        candidates: [
          { id: 10n, warehouseCompanyId: 2n, code: 'incoming' },
          { id: 11n, warehouseCompanyId: 1n, code: 'outgoing' },
          { id: 12n, warehouseCompanyId: 1n, code: 'incoming' },
          { id: 13n, warehouseCompanyId: 1n, code: 'incoming' },
        ],
      }),
    ).toBe(12n);
  });

  test('returns null when no incoming picking type matches the company', () => {
    expect(
      selectDefaultPickingTypeId({
        companyId: 1n,
        candidates: [
          { id: 10n, warehouseCompanyId: 2n, code: 'incoming' },
          { id: 11n, warehouseCompanyId: null, code: 'incoming' },
        ],
      }),
    ).toBeNull();
    expect(selectDefaultPickingTypeId({ companyId: 1n, candidates: [] })).toBeNull();
  });
});

describe('needsWarehouseRedirectWarning (_default_picking_type_id, purchase_requisition.py:9-13)', () => {
  test('warns only when no picking type was found', () => {
    expect(needsWarehouseRedirectWarning(null)).toBe(true);
    expect(needsWarehouseRedirectWarning(7n)).toBe(false);
  });
});

describe('prepareRequisitionLineMoveDestIds (_prepare_purchase_order_line, purchase_requisition.py:28-31)', () => {
  test('links the downstream move when present', () => {
    expect(prepareRequisitionLineMoveDestIds(5n)).toEqual([5n]);
  });

  test('links nothing when there is no downstream move', () => {
    expect(prepareRequisitionLineMoveDestIds(null)).toEqual([]);
  });
});

describe('applyRequisitionOnchange (_onchange_requisition_id, purchase.py:10-14)', () => {
  test('copies the requisition operation type when a requisition is selected', () => {
    expect(
      applyRequisitionOnchange({
        hasRequisition: true,
        requisitionPickingTypeId: 3n,
        currentPickingTypeId: 9n,
      }),
    ).toBe(3n);
  });

  test('clears the operation type when the selected requisition has none', () => {
    expect(
      applyRequisitionOnchange({
        hasRequisition: true,
        requisitionPickingTypeId: null,
        currentPickingTypeId: 9n,
      }),
    ).toBeNull();
  });

  test('keeps the current operation type when no requisition is selected', () => {
    expect(
      applyRequisitionOnchange({
        hasRequisition: false,
        requisitionPickingTypeId: null,
        currentPickingTypeId: 9n,
      }),
    ).toBe(9n);
  });
});

describe('getSupplierRequisitionId (_get_supplier_requisition, stock.py:30-33)', () => {
  test('reads the requisition from the supplierinfo', () => {
    expect(getSupplierRequisitionId({ purchaseRequisitionId: 4n })).toBe(4n);
    expect(getSupplierRequisitionId({ purchaseRequisitionId: null })).toBeNull();
  });

  test('missing supplierinfo means no requisition', () => {
    expect(getSupplierRequisitionId(null)).toBeNull();
    expect(getSupplierRequisitionId(undefined)).toBeNull();
  });
});

describe('preparePurchaseOrderRequisitionValues (_prepare_purchase_order, stock.py:10-19)', () => {
  test('copies requisition name, id and currency onto the PO values', () => {
    expect(
      preparePurchaseOrderRequisitionValues({ id: 7n, name: 'BO001', currencyId: 3n }),
    ).toEqual({ partnerRef: 'BO001', requisitionId: 7n, currencyId: 3n });
  });

  test('omits currency when the requisition has none', () => {
    expect(
      preparePurchaseOrderRequisitionValues({ id: 7n, name: 'BO001', currencyId: null }),
    ).toEqual({
      partnerRef: 'BO001',
      requisitionId: 7n,
    });
  });

  test('clears partner ref and requisition id when there is no requisition', () => {
    expect(preparePurchaseOrderRequisitionValues(null)).toEqual({
      partnerRef: null,
      requisitionId: null,
    });
  });
});

describe('addRequisitionToPoDomain (_make_po_get_domain, stock.py:21-28)', () => {
  test('adds the requisition filter when present', () => {
    expect(
      addRequisitionToPoDomain(
        [
          ['partner_id', '=', 1n],
          ['state', '=', 'draft'],
        ],
        5n,
      ),
    ).toEqual([
      ['partner_id', '=', 1n],
      ['state', '=', 'draft'],
      ['requisition_id', '=', 5n],
    ]);
  });

  test('leaves the domain unchanged without a requisition', () => {
    const domain = [['partner_id', '=', 1n]] as const;
    expect(addRequisitionToPoDomain(domain, null)).toEqual([['partner_id', '=', 1n]]);
  });
});

describe('selectUpstreamRequisitionDocuments (_get_upstream_documents_and_responsibles, stock.py:42-48)', () => {
  test('returns active requisition documents and keeps visited to the caller', () => {
    expect(
      selectUpstreamRequisitionDocuments([
        { requisitionId: 1n, requisitionUserId: 10n, requisitionState: 'ongoing' },
        { requisitionId: 2n, requisitionUserId: 20n, requisitionState: 'done' },
        { requisitionId: 3n, requisitionUserId: null, requisitionState: 'draft' },
        { requisitionId: 4n, requisitionUserId: 40n, requisitionState: 'cancel' },
      ]),
    ).toEqual([
      { requisitionId: 1n, userId: 10n },
      { requisitionId: 3n, userId: null },
    ]);
  });

  test('returns an empty list when lines exist but all requisitions are closed', () => {
    expect(
      selectUpstreamRequisitionDocuments([
        { requisitionId: 1n, requisitionUserId: 10n, requisitionState: 'done' },
        { requisitionId: 2n, requisitionUserId: 20n, requisitionState: 'cancel' },
      ]),
    ).toEqual([]);
  });

  test('returns null to delegate to super when there are no requisition lines', () => {
    expect(selectUpstreamRequisitionDocuments([])).toBeNull();
  });

  test('excludes exactly done and cancel states', () => {
    expect([...EXCLUDED_REQUISITION_STATES].sort()).toEqual(['cancel', 'done']);
  });
});

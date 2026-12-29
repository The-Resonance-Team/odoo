// Odoo 20 source: odoo-old/addons/purchase_requisition/models/purchase_requisition.py:47-160.
import { describe, expect, test } from 'bun:test';

import {
  BLANKET_ORDER_SEQUENCE_CODE,
  PURCHASE_TEMPLATE_SEQUENCE_CODE,
  REQUISITION_DATE_ERROR,
  REQUISITION_NOT_DRAFT_RENAME_ERROR,
  computeRequisitionCurrencyId,
  computeRequisitionOrderCount,
  computeRequisitionState,
  filterCancellablePurchaseOrders,
  findBlockingPurchaseOrders,
  isRequisitionDeletable,
  planRequisitionRename,
  selectRequisitionSequenceCode,
  validateBlanketOrderConfirmation,
  validateRequisitionDates,
} from '../index';

describe('purchase.requisition', () => {
  test('_compute_currency_id: the vendor purchase currency wins', () => {
    expect(computeRequisitionCurrencyId({ vendorPurchaseCurrency: 7, companyCurrency: 1 })).toBe(7);
  });

  test('_compute_currency_id: no vendor currency falls back to the company', () => {
    expect(computeRequisitionCurrencyId({ vendorPurchaseCurrency: null, companyCurrency: 1 })).toBe(
      1,
    );
  });

  test('_compute_orders_number: the number of purchase orders', () => {
    expect(computeRequisitionOrderCount([1, 2, 3])).toBe(3);
    expect(computeRequisitionOrderCount([])).toBe(0);
  });

  test('_check_dates: an end date before the start date is reported with the name', () => {
    expect(
      validateRequisitionDates([
        { name: 'AGR/001', dateStart: '2026-01-10', dateEnd: '2026-01-09' },
        { name: 'AGR/002', dateStart: '2026-01-01', dateEnd: '2026-01-31' },
      ]),
    ).toBe(REQUISITION_DATE_ERROR + 'AGR/001');
  });

  test('_check_dates: several invalid agreements are joined with a comma', () => {
    expect(
      validateRequisitionDates([
        { name: 'A', dateStart: '2026-02-01', dateEnd: '2026-01-01' },
        { name: 'B', dateStart: '2026-03-01', dateEnd: '2026-02-01' },
      ]),
    ).toBe(REQUISITION_DATE_ERROR + 'A, B');
  });

  test('_check_dates: equal or partial dates are valid', () => {
    expect(
      validateRequisitionDates([
        { name: 'A', dateStart: '2026-01-10', dateEnd: '2026-01-10' },
        { name: 'B', dateStart: '2026-01-10', dateEnd: null },
        { name: 'C', dateStart: null, dateEnd: '2026-01-01' },
      ]),
    ).toBeNull();
  });

  test('create: the sequence code follows the agreement type', () => {
    expect(selectRequisitionSequenceCode('blanket_order')).toBe(BLANKET_ORDER_SEQUENCE_CODE);
    expect(selectRequisitionSequenceCode('purchase_template')).toBe(
      PURCHASE_TEMPLATE_SEQUENCE_CODE,
    );
  });

  test('write: an unchanged type and company do not rename', () => {
    expect(
      planRequisitionRename({
        requisitionType: 'blanket_order',
        companyId: 1,
        state: 'draft',
        changes: {},
      }),
    ).toEqual({ shouldRename: false, error: null, resetDates: false, sequenceCode: null });
  });

  test('write: a draft type change renames and a template clears the dates', () => {
    expect(
      planRequisitionRename({
        requisitionType: 'blanket_order',
        companyId: 1,
        state: 'draft',
        changes: { requisitionType: 'purchase_template' },
      }),
    ).toEqual({
      shouldRename: true,
      error: null,
      resetDates: true,
      sequenceCode: PURCHASE_TEMPLATE_SEQUENCE_CODE,
    });
  });

  test('write: a draft company change renames with the same type', () => {
    expect(
      planRequisitionRename({
        requisitionType: 'blanket_order',
        companyId: 1,
        state: 'draft',
        changes: { companyId: 2 },
      }),
    ).toEqual({
      shouldRename: true,
      error: null,
      resetDates: false,
      sequenceCode: BLANKET_ORDER_SEQUENCE_CODE,
    });
  });

  test('write: a non-draft agreement cannot change type or company', () => {
    expect(
      planRequisitionRename({
        requisitionType: 'blanket_order',
        companyId: 1,
        state: 'confirmed',
        changes: { requisitionType: 'purchase_template' },
      }),
    ).toEqual({
      shouldRename: true,
      error: REQUISITION_NOT_DRAFT_RENAME_ERROR,
      resetDates: false,
      sequenceCode: null,
    });
  });

  test('_unlink_if_draft_or_cancel: only draft and cancelled agreements are deletable', () => {
    expect(isRequisitionDeletable('draft')).toBe(true);
    expect(isRequisitionDeletable('cancel')).toBe(true);
    expect(isRequisitionDeletable('confirmed')).toBe(false);
    expect(isRequisitionDeletable('done')).toBe(false);
  });

  test('action_confirm: a blanket order product line needs a price', () => {
    expect(
      validateBlanketOrderConfirmation('blanket_order', [
        { displayType: null, priceUnit: 0, productQty: 1 },
      ]),
    ).toEqual({ kind: 'missing_price', lineIndex: 0 });
  });

  test('action_confirm: a blanket order product line needs a quantity', () => {
    expect(
      validateBlanketOrderConfirmation('blanket_order', [
        { displayType: null, priceUnit: 10, productQty: 0 },
      ]),
    ).toEqual({ kind: 'missing_quantity', lineIndex: 0 });
  });

  test('action_confirm: display lines are skipped and the index is the input index', () => {
    expect(
      validateBlanketOrderConfirmation('blanket_order', [
        { displayType: 'line_section', priceUnit: 0, productQty: 0 },
        { displayType: null, priceUnit: 10, productQty: 2 },
        { displayType: null, priceUnit: 0, productQty: 2 },
      ]),
    ).toEqual({ kind: 'missing_price', lineIndex: 2 });
  });

  test('action_confirm: a purchase template has no blanket order checks', () => {
    expect(
      validateBlanketOrderConfirmation('purchase_template', [
        { displayType: null, priceUnit: 0, productQty: 0 },
      ]),
    ).toBeNull();
  });

  test('action_cancel: only draft purchase orders are cancelled', () => {
    expect(
      filterCancellablePurchaseOrders([
        { id: 1, state: 'draft' },
        { id: 2, state: 'purchase' },
        { id: 3, state: 'sent' },
      ]),
    ).toEqual([{ id: 1, state: 'draft' }]);
  });

  test('action_done: draft, sent and to approve orders block closing', () => {
    expect(
      findBlockingPurchaseOrders([
        { id: 1, state: 'draft' },
        { id: 2, state: 'purchase' },
        { id: 3, state: 'sent' },
        { id: 4, state: 'to approve' },
        { id: 5, state: 'cancel' },
      ]),
    ).toEqual([
      { id: 1, state: 'draft' },
      { id: 3, state: 'sent' },
      { id: 4, state: 'to approve' },
    ]);
  });

  test('the action selection assigns the button target state', () => {
    expect(computeRequisitionState('confirm')).toBe('confirmed');
    expect(computeRequisitionState('draft')).toBe('draft');
    expect(computeRequisitionState('done')).toBe('done');
    expect(computeRequisitionState('cancel')).toBe('cancel');
  });
});

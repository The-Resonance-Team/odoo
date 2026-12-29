import { describe, expect, test } from 'bun:test';

import {
  canCreateLot,
  checkSubcontractorMoveState,
  computeIsQuantityDoneEditable,
  computeShowInfo,
  copyLocationId,
  generateSerialNumbersContext,
  getRawMovePartnerId,
  isShowSubcontractingDetailsVisible,
  isSubcontractReturn,
  planCancelSubcontractProductions,
  planDatePropagation,
  shouldBypassReservation,
  shouldClearProductionAssignationDomain,
  shouldCountForQuantityReceived,
  shouldUseProductionOrigin,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_move.py.

describe('subcontract receipt computes', () => {
  // _compute_show_subcontracting_details_visible, stock_move.py:21-33.
  test('the details button needs lines, quantity and an open production', () => {
    const base = {
      isSubcontract: true,
      hasMoveLines: true,
      isQuantityZero: false,
      productionStates: ['confirmed'],
    };
    expect(isShowSubcontractingDetailsVisible(base)).toBe(true);
    expect(isShowSubcontractingDetailsVisible({ ...base, isSubcontract: false })).toBe(false);
    expect(isShowSubcontractingDetailsVisible({ ...base, hasMoveLines: false })).toBe(false);
    expect(isShowSubcontractingDetailsVisible({ ...base, isQuantityZero: true })).toBe(false);
    expect(isShowSubcontractingDetailsVisible({ ...base, productionStates: ['cancel'] })).toBe(
      false,
    );
    expect(isShowSubcontractingDetailsVisible({ ...base, productionStates: [] })).toBe(false);
  });

  // _compute_show_info, stock_move.py:35-41.
  test('a subcontract receipt shows a lot many2one instead of lot text', () => {
    expect(
      computeShowInfo({ isSubcontract: true, showLotsText: true, showLotsM2o: false }),
    ).toEqual({
      showLotsText: false,
      showLotsM2o: true,
    });
    expect(
      computeShowInfo({ isSubcontract: false, showLotsText: true, showLotsM2o: false }),
    ).toEqual({
      showLotsText: true,
      showLotsM2o: false,
    });
    expect(
      computeShowInfo({ isSubcontract: true, showLotsText: false, showLotsM2o: true }),
    ).toEqual({
      showLotsText: false,
      showLotsM2o: true,
    });
  });

  // _compute_is_quantity_done_editable, stock_move.py:43-51.
  test('the done quantity is not editable for tracked subcontract receipts', () => {
    expect(computeIsQuantityDoneEditable(true, 'lot', true)).toBe(false);
    expect(computeIsQuantityDoneEditable(true, 'serial', true)).toBe(false);
    expect(computeIsQuantityDoneEditable(true, 'none', false)).toBe(true);
    expect(computeIsQuantityDoneEditable(false, 'lot', true)).toBe(true);
  });

  // copy_data, stock_move.py:53-61.
  test('a copied subcontract receipt keeps the picking source location', () => {
    expect(
      copyLocationId({
        isSubcontract: true,
        hasLocationInDefault: false,
        pickingLocationId: 4n,
        baseLocationId: 9n,
      }),
    ).toBe(4n);
    expect(
      copyLocationId({
        isSubcontract: true,
        hasLocationInDefault: true,
        pickingLocationId: 4n,
        baseLocationId: 9n,
      }),
    ).toBe(9n);
    expect(
      copyLocationId({
        isSubcontract: false,
        hasLocationInDefault: false,
        pickingLocationId: 4n,
        baseLocationId: 9n,
      }),
    ).toBe(9n);
  });
});

describe('subcontract receipt writes', () => {
  // write date branch, stock_move.py:63-79.
  test('a date change propagates to the open productions', () => {
    const date = new Date('2024-01-10T00:00:00Z');
    expect(
      planDatePropagation([
        {
          date,
          state: 'assigned',
          isSubcontract: true,
          origProductions: [
            { id: 1n, state: 'confirmed' },
            { id: 1n, state: 'confirmed' },
            { id: 2n, state: 'done' },
          ],
        },
        {
          date,
          state: 'done',
          isSubcontract: true,
          origProductions: [{ id: 3n, state: 'confirmed' }],
        },
        {
          date,
          state: 'assigned',
          isSubcontract: false,
          origProductions: [{ id: 4n, state: 'confirmed' }],
        },
      ]),
    ).toEqual([{ productionIds: [1n], date }]);
  });

  // _action_cancel, stock_move.py:131-148.
  test('cancelling a receipt cancels the productions not being processed', () => {
    const moves = [
      {
        isSubcontract: true,
        origProductions: [
          { id: 1n, state: 'confirmed' },
          { id: 2n, state: 'cancel' },
          { id: 3n, state: 'progress' },
        ],
      },
      {
        isSubcontract: true,
        origProductions: [
          { id: 4n, state: 'confirmed' },
          { id: 1n, state: 'confirmed' },
        ],
      },
      { isSubcontract: false, origProductions: [{ id: 5n, state: 'confirmed' }] },
    ];
    expect(planCancelSubcontractProductions(moves, null)).toEqual([1n, 3n, 4n]);
    expect(planCancelSubcontractProductions(moves, [3n])).toEqual([1n, 4n]);
  });

  // _should_bypass_reservation, stock_move.py:185-190.
  test('a subcontract move bypasses the reservation', () => {
    expect(shouldBypassReservation(false, true)).toBe(true);
    expect(shouldBypassReservation(true, false)).toBe(true);
    expect(shouldBypassReservation(false, false)).toBe(false);
  });

  // _should_count_for_quantity_received, stock_move.py:196-198.
  test('subcontract moves and locations count as received', () => {
    expect(shouldCountForQuantityReceived(false, false, false)).toBe(false);
    expect(shouldCountForQuantityReceived(false, true, false)).toBe(true);
    expect(shouldCountForQuantityReceived(false, false, true)).toBe(true);
  });

  // _check_access_if_subcontractor, stock_move.py:200-203.
  test('a portal user cannot write a done move', () => {
    expect(
      checkSubcontractorMoveState({
        isPortal: true,
        isSuperuser: false,
        state: 'done',
        defaultState: null,
      }),
    ).toBe('portal-done-state');
    expect(
      checkSubcontractorMoveState({
        isPortal: true,
        isSuperuser: false,
        state: null,
        defaultState: 'done',
      }),
    ).toBe('portal-done-state');
    expect(
      checkSubcontractorMoveState({
        isPortal: true,
        isSuperuser: false,
        state: 'assigned',
        defaultState: null,
      }),
    ).toBeNull();
    expect(
      checkSubcontractorMoveState({
        isPortal: true,
        isSuperuser: true,
        state: 'done',
        defaultState: null,
      }),
    ).toBeNull();
    expect(
      checkSubcontractorMoveState({
        isPortal: false,
        isSuperuser: false,
        state: 'done',
        defaultState: null,
      }),
    ).toBeNull();
  });
});

describe('subcontract helpers', () => {
  // _is_subcontract_return, stock_move.py:205-212.
  test('a return of a subcontract receipt goes back to the subcontractor', () => {
    const base = {
      isSubcontract: false,
      originReturnedIsSubcontract: true,
      locationDestId: 5n,
      partnerSubcontractorLocationId: 5n,
    };
    expect(isSubcontractReturn(base)).toBe(true);
    expect(isSubcontractReturn({ ...base, originReturnedIsSubcontract: false })).toBe(false);
    expect(isSubcontractReturn({ ...base, isSubcontract: true })).toBe(false);
    expect(isSubcontractReturn({ ...base, locationDestId: 6n })).toBe(false);
  });

  // _can_create_lot, stock_move.py:214-215.
  test('the forced lot many2one allows lot creation', () => {
    expect(canCreateLot(false, true)).toBe(true);
    expect(canCreateLot(true, false)).toBe(true);
    expect(canCreateLot(false, false)).toBe(false);
  });

  // _get_partner_id, stock_move.py:249-254.
  test('a resupplied raw move of a subcontracted MO belongs to the subcontractor', () => {
    expect(
      getRawMovePartnerId({
        subcontractorId: 7n,
        ruleRouteId: 3n,
        resupplyRouteId: 3n,
        basePartnerId: null,
      }),
    ).toBe(7n);
    expect(
      getRawMovePartnerId({
        subcontractorId: 7n,
        ruleRouteId: 4n,
        resupplyRouteId: 3n,
        basePartnerId: 8n,
      }),
    ).toBe(8n);
    expect(
      getRawMovePartnerId({
        subcontractorId: 7n,
        ruleRouteId: 3n,
        resupplyRouteId: null,
        basePartnerId: 8n,
      }),
    ).toBe(8n);
  });

  // _get_production_assignation_domain, stock_move.py:256-259.
  test('the assignation domain is emptied for a subcontract destination', () => {
    expect(shouldClearProductionAssignationDomain(7n)).toBe(true);
    expect(shouldClearProductionAssignationDomain(null)).toBe(false);
  });

  // _should_use_production_origin, stock_move.py:261-266.
  test('a subcontracted MO keeps the receipt as origin', () => {
    expect(shouldUseProductionOrigin(7n, true)).toBe(false);
    expect(shouldUseProductionOrigin(null, true)).toBe(true);
    expect(shouldUseProductionOrigin(null, false)).toBe(false);
  });

  // _generate_serial_numbers, stock_move.py:270-273.
  test('a subcontract move forces the lot many2one for serial numbers', () => {
    expect(generateSerialNumbersContext(true)).toEqual({ forceLotM2o: true });
    expect(generateSerialNumbersContext(false)).toEqual({});
  });
});

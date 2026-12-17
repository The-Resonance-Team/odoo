import { describe, expect, test } from 'bun:test';

import { buildOpenMatchedSerialAction, computeMatchSerial } from '../index';

// Odoo 20 source: odoo-old/addons/stock_maintenance/models/maintenance.py
// (pinned 67611077d3ee), lines cited per describe. stock_maintenance ships no
// Odoo tests.

const counts = new Map([
  ['SN-1', 1],
  ['SN-2', 2],
]);

describe('computeMatchSerial (_compute_match_serial, :12-24)', () => {
  test('a serial number with a matching lot is flagged', () => {
    expect(
      computeMatchSerial({
        canReadLot: true,
        hasProductionLotGroup: true,
        serialNo: 'SN-2',
        matchedSerialCounts: counts,
      }),
    ).toBe(true);
  });

  test('an unmatched or unset serial number is not flagged', () => {
    expect(
      computeMatchSerial({
        canReadLot: true,
        hasProductionLotGroup: true,
        serialNo: 'SN-3',
        matchedSerialCounts: counts,
      }),
    ).toBe(false);
    expect(
      computeMatchSerial({
        canReadLot: true,
        hasProductionLotGroup: true,
        serialNo: null,
        matchedSerialCounts: counts,
      }),
    ).toBe(false);
  });

  test('without lot access or the group nothing is flagged', () => {
    expect(
      computeMatchSerial({
        canReadLot: false,
        hasProductionLotGroup: true,
        serialNo: 'SN-1',
        matchedSerialCounts: counts,
      }),
    ).toBe(false);
    expect(
      computeMatchSerial({
        canReadLot: true,
        hasProductionLotGroup: false,
        serialNo: 'SN-1',
        matchedSerialCounts: counts,
      }),
    ).toBe(false);
  });
});

describe('buildOpenMatchedSerialAction (action_open_matched_serial, :26-44)', () => {
  const action = { type: 'ir.actions.act_window', res_model: 'stock.lot', name: 'Lots' };

  test('a single match opens the form on the lot', () => {
    expect(buildOpenMatchedSerialAction({ action, matchingSerialIds: [4n] })).toEqual({
      ...action,
      views: [[false, 'form']],
      res_id: 4n,
    });
  });

  test('several matches open the list and form filtered to them', () => {
    expect(buildOpenMatchedSerialAction({ action, matchingSerialIds: [4n, 5n] })).toEqual({
      ...action,
      context: {},
      views: [
        [false, 'list'],
        [false, 'form'],
      ],
      domain: [['id', 'in', [4n, 5n]]],
    });
  });

  test('no action xmlid gives no action', () => {
    expect(buildOpenMatchedSerialAction({ action: null, matchingSerialIds: [4n] })).toBeNull();
  });
});

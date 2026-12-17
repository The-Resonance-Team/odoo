import { describe, expect, test } from 'bun:test';

import {
  computeDockIds,
  planAutoprintReportActions,
  planPickingBatchWrite,
  searchZipDomain,
  selectMovesToResetLocation,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_fleet/models/stock_picking.py (pinned
// 67611077d3ee), lines cited per describe. stock_fleet ships no Odoo tests.

describe('computeDockIds (_compute_dock_ids, :27-31)', () => {
  test('a changed warehouse clears the docks', () => {
    expect(computeDockIds({ warehouseChanged: true, dockIds: [1n, 2n] })).toEqual([]);
  });

  test('otherwise the docks are kept', () => {
    expect(computeDockIds({ warehouseChanged: true, dockIds: [] })).toEqual([]);
    expect(computeDockIds({ warehouseChanged: false, dockIds: [1n, 2n] })).toEqual([1n, 2n]);
  });
});

describe('searchZipDomain (_search_zip, :39-42)', () => {
  test('the zip is searched on the partner', () => {
    expect(searchZipDomain('ilike', '750')).toEqual([['partner_id.zip', 'ilike', '750']]);
  });

  test('negative operators are not supported', () => {
    for (const operator of ['!=', 'not in', 'not ilike', 'not any']) {
      expect(searchZipDomain(operator, '750')).toBeNull();
    }
  });
});

describe('planPickingBatchWrite (StockPicking.write, :44-53)', () => {
  test('a batch with a dock pushes it to the moves', () => {
    expect(
      planPickingBatchWrite({ batchIdInVals: true, batchExists: true, batchDockId: 5n }),
    ).toEqual({ setMovesDestinationToDock: true, resetLocation: false });
  });

  test('no batch or no dock resets the locations', () => {
    expect(
      planPickingBatchWrite({ batchIdInVals: true, batchExists: false, batchDockId: null }),
    ).toEqual({ setMovesDestinationToDock: false, resetLocation: true });
    expect(
      planPickingBatchWrite({ batchIdInVals: true, batchExists: true, batchDockId: null }),
    ).toEqual({ setMovesDestinationToDock: false, resetLocation: true });
  });

  test('a write without batch_id plans nothing', () => {
    expect(
      planPickingBatchWrite({ batchIdInVals: false, batchExists: true, batchDockId: 5n }),
    ).toEqual({ setMovesDestinationToDock: false, resetLocation: false });
  });
});

describe('selectMovesToResetLocation (_reset_location, :55-58)', () => {
  const locations = [
    { id: 1n, name: 'WH', usage: 'view', locationId: null },
    { id: 2n, name: 'Stock', usage: 'internal', locationId: 1n },
    { id: 3n, name: 'Shelf', usage: 'internal', locationId: 2n },
    { id: 4n, name: 'Other', usage: 'internal', locationId: 1n },
  ];

  test('a move outside the picking destination subtree is selected', () => {
    expect(
      selectMovesToResetLocation({
        pickingLocationDestId: 2n,
        moves: [
          { id: 10n, locationDestId: 3n },
          { id: 11n, locationDestId: 4n },
          { id: 12n, locationDestId: 2n },
          { id: 13n, locationDestId: null },
        ],
        locations,
      }),
    ).toEqual([11n, 13n]);
  });

  test('a destination missing from the table is outside the subtree', () => {
    expect(
      selectMovesToResetLocation({
        pickingLocationDestId: 2n,
        moves: [{ id: 10n, locationDestId: 99n }],
        locations,
      }),
    ).toEqual([10n]);
  });
});

describe('planAutoprintReportActions (_get_autoprint_report_actions, :60-72)', () => {
  const pickings = [
    { id: 1n, pickingTypeCode: 'outgoing', autoPrintCmrReport: true },
    { id: 2n, pickingTypeCode: 'outgoing', autoPrintCmrReport: false },
    { id: 3n, pickingTypeCode: 'incoming', autoPrintCmrReport: true },
  ];

  test('outgoing pickings with auto-print get the picking report', () => {
    expect(planAutoprintReportActions({ pickings, batchesToValidate: null })).toEqual([
      { reportXmlid: 'stock_fleet.action_report_cmr', resIds: [1n] },
    ]);
  });

  test('validating batches reports on the batches', () => {
    expect(planAutoprintReportActions({ pickings, batchesToValidate: [7n] })).toEqual([
      { reportXmlid: 'stock_fleet.action_report_cmr_batch', resIds: [7n] },
    ]);
  });

  test('no outgoing auto-print picking gives no action', () => {
    expect(
      planAutoprintReportActions({ pickings: [pickings[1], pickings[2]], batchesToValidate: null }),
    ).toEqual([]);
  });
});

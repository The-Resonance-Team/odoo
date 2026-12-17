import { describe, expect, test } from 'bun:test';

import {
  computeBatchEndDate,
  computeCapacityPercentage,
  computeDockId,
  computeDriverId,
  computeMergedBatchVals,
  computeVehicleCategoryId,
  orderPickingsOnZip,
  planMovesDestinationToDock,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_fleet/models/stock_picking_batch.py
// (pinned 67611077d3ee), lines cited per describe. stock_fleet ships no Odoo
// tests, so there is no Odoo test case to cite.

describe('computeBatchEndDate (_compute_end_date, :34-38)', () => {
  const scheduled = new Date('2026-12-17T10:00:00Z');

  test('an unset end date becomes the scheduled date plus one hour', () => {
    expect(computeBatchEndDate({ endDate: null, scheduledDate: scheduled })).toEqual(
      new Date('2026-12-17T11:00:00Z'),
    );
  });

  test('an end date before the scheduled date is pushed', () => {
    expect(
      computeBatchEndDate({
        endDate: new Date('2026-12-17T09:00:00Z'),
        scheduledDate: scheduled,
      }),
    ).toEqual(new Date('2026-12-17T11:00:00Z'));
  });

  test('a later end date is kept; no scheduled date clears it', () => {
    const endDate = new Date('2026-12-17T12:00:00Z');
    expect(computeBatchEndDate({ endDate, scheduledDate: scheduled })).toBe(endDate);
    expect(computeBatchEndDate({ endDate: null, scheduledDate: null })).toBeNull();
  });
});

describe('vehicle computes (:40-43, :59-62)', () => {
  test('the category and driver are copied from the vehicle', () => {
    expect(computeVehicleCategoryId(7n)).toBe(7n);
    expect(computeVehicleCategoryId(null)).toBeNull();
    expect(computeDriverId(3n)).toBe(3n);
    expect(computeDriverId(null)).toBeNull();
  });
});

describe('computeDockId (_compute_dock_id, :45-51)', () => {
  const base = {
    pickingTypeChanged: false,
    currentDockId: 5n,
    pickingLocationIds: [9n],
    allowedDockIds: [9n, 10n],
  };

  test('a single picking location that is an allowed dock wins', () => {
    expect(computeDockId(base)).toBe(9n);
  });

  test('a changed picking type clears the dock first', () => {
    expect(computeDockId({ ...base, pickingTypeChanged: true, allowedDockIds: [] })).toBeNull();
  });

  test('several locations or a disallowed one keep the current dock', () => {
    expect(computeDockId({ ...base, pickingLocationIds: [9n, 10n] })).toBe(5n);
    expect(computeDockId({ ...base, allowedDockIds: [] })).toBe(5n);
  });

  test('no picking keeps the current dock', () => {
    expect(computeDockId({ ...base, pickingLocationIds: [] })).toBe(5n);
  });
});

describe('computeCapacityPercentage (_compute_capacity_percentage, :64-73)', () => {
  test('the used percentages are load over capacity', () => {
    expect(
      computeCapacityPercentage({
        estimatedShippingWeight: 250,
        weightCapacity: 1000,
        estimatedShippingVolume: 3,
        volumeCapacity: 6,
      }),
    ).toEqual({ usedWeightPercentage: 25, usedVolumePercentage: 50 });
  });

  test('a zero capacity gives no percentage', () => {
    expect(
      computeCapacityPercentage({
        estimatedShippingWeight: 250,
        weightCapacity: 0,
        estimatedShippingVolume: 3,
        volumeCapacity: 0,
      }),
    ).toEqual({ usedWeightPercentage: null, usedVolumePercentage: null });
  });
});

describe('orderPickingsOnZip (order_on_zip, :91-94)', () => {
  test('pickings are stably sorted by zip and numbered', () => {
    expect(
      orderPickingsOnZip([
        { pickingId: 1n, zip: '75000' },
        { pickingId: 2n, zip: null },
        { pickingId: 3n, zip: '1000' },
        { pickingId: 4n, zip: '75000' },
      ]),
    ).toEqual([
      { pickingId: 2n, batchSequence: 0 },
      { pickingId: 3n, batchSequence: 1 },
      { pickingId: 1n, batchSequence: 2 },
      { pickingId: 4n, batchSequence: 3 },
    ]);
  });
});

describe('planMovesDestinationToDock (_set_moves_destination_to_dock, :97-104)', () => {
  test('a dock is a destination for internal and incoming operations', () => {
    expect(
      planMovesDestinationToDock({ dockId: 5n, pickingTypeCode: 'incoming', moveIds: [1n, 2n] }),
    ).toEqual({ kind: 'write', field: 'location_dest_id', value: 5n, moveIds: [1n, 2n] });
    expect(
      planMovesDestinationToDock({ dockId: 5n, pickingTypeCode: 'internal', moveIds: [1n] }),
    ).toEqual({ kind: 'write', field: 'location_dest_id', value: 5n, moveIds: [1n] });
  });

  test('an outgoing operation uses the dock as source', () => {
    expect(
      planMovesDestinationToDock({ dockId: 5n, pickingTypeCode: 'outgoing', moveIds: [1n] }),
    ).toEqual({ kind: 'write', field: 'location_id', value: 5n, moveIds: [1n] });
  });

  test('without a dock the locations are reset', () => {
    expect(
      planMovesDestinationToDock({ dockId: null, pickingTypeCode: 'incoming', moveIds: [1n] }),
    ).toEqual({ kind: 'reset' });
  });
});

describe('computeMergedBatchVals (_get_merged_batch_vals, :106-113)', () => {
  test('the vehicle and dock are added to the super values', () => {
    expect(
      computeMergedBatchVals({ baseVals: { name: 'B1' }, vehicleId: 2n, dockId: null }),
    ).toEqual({ name: 'B1', vehicle_id: 2n, dock_id: null });
  });
});

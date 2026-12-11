import { describe, expect, test } from 'bun:test';

import {
  planPurchaseOrderVehiclePropagation,
  type BillLineAfterMatch,
  type BillLineVehicleValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_fleet/models/account_move.py
// (pinned 67611077d3ee), _link_bill_origin_to_purchase_orders :41-67.
// Odoo cases (cross-addon, the bill is imported from UBL and matched with a
// purchase order): odoo-old/addons/purchase_edi_ubl_bis3/tests/
// test_account_move_import.py test_po_total_match_keeps_imported_vehicles,
// test_po_total_match_keeps_single_vehicle and
// test_po_total_match_ambiguous_vehicle_not_set.

const before = (
  lineId: bigint,
  productId: bigint | null,
  vehicleId: bigint | null,
  moveId = 1n,
): BillLineVehicleValues => ({ lineId, moveId, productId, vehicleId });

const after = (
  lineId: bigint,
  productId: bigint | null,
  vehicleId: bigint | null,
  displayType: BillLineAfterMatch['displayType'] = 'product',
  moveId = 1n,
): BillLineAfterMatch => ({ lineId, moveId, productId, displayType, vehicleId });

describe('planPurchaseOrderVehiclePropagation (_link_bill_origin_to_purchase_orders, :41-67)', () => {
  test('each replaced line gives its vehicle to the new line of the same product', () => {
    // test_po_total_match_keeps_imported_vehicles: two products, one vehicle each
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [before(1n, 10n, 100n), before(2n, 20n, 200n)],
        linesAfter: [after(11n, 10n, null), after(12n, 20n, null)],
      }),
    ).toEqual({
      vehicleUpdates: [
        { lineId: 11n, vehicleId: 100n },
        { lineId: 12n, vehicleId: 200n },
      ],
      lostVehicles: [],
    });
  });

  test('a shared vehicle goes to every new line when its product is unambiguous', () => {
    // test_po_total_match_keeps_single_vehicle: one line, two order lines
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [before(1n, 10n, 100n)],
        linesAfter: [after(11n, 10n, null), after(12n, 20n, null)],
      }),
    ).toEqual({
      vehicleUpdates: [
        { lineId: 11n, vehicleId: 100n },
        { lineId: 12n, vehicleId: 100n },
      ],
      lostVehicles: [],
    });
  });

  test('ambiguous products set no vehicle and report the lost one', () => {
    // test_po_total_match_ambiguous_vehicle_not_set: same product with two vehicles
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [before(1n, 10n, 100n), before(2n, 10n, 200n)],
        linesAfter: [after(11n, 10n, null)],
      }),
    ).toEqual({ vehicleUpdates: [], lostVehicles: [{ moveId: 1n, vehicleIds: [100n, 200n] }] });
  });

  test('an empty vehicle next to a set one is ambiguous too', () => {
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [before(1n, 10n, 100n), before(2n, 10n, null)],
        linesAfter: [after(11n, 10n, null)],
      }),
    ).toEqual({ vehicleUpdates: [], lostVehicles: [{ moveId: 1n, vehicleIds: [100n] }] });
  });

  test('a move whose replaced lines had no vehicle is skipped', () => {
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [before(1n, 10n, null), before(2n, 20n, null)],
        linesAfter: [after(11n, 10n, null)],
      }),
    ).toEqual({ vehicleUpdates: [], lostVehicles: [] });
  });

  test('a product missing from the map falls back to every vehicle when there is one', () => {
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [before(1n, 10n, 100n)],
        linesAfter: [after(11n, 30n, null)],
      }),
    ).toEqual({ vehicleUpdates: [{ lineId: 11n, vehicleId: 100n }], lostVehicles: [] });
  });

  test('only product lines that are new are updated', () => {
    // Line 1 was replaced (it is gone); the tax line is not a product line.
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [before(1n, 10n, 100n)],
        linesAfter: [after(12n, 10n, null, 'tax'), after(13n, 10n, null)],
      }),
    ).toEqual({ vehicleUpdates: [{ lineId: 13n, vehicleId: 100n }], lostVehicles: [] });
  });

  test('a vehicle already carried by another new line is not reported lost', () => {
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [before(1n, 10n, 100n), before(2n, 10n, 200n)],
        linesAfter: [after(12n, 20n, 100n)],
      }),
    ).toEqual({ vehicleUpdates: [], lostVehicles: [{ moveId: 1n, vehicleIds: [200n] }] });
  });

  test('no replaced lines plan nothing', () => {
    expect(
      planPurchaseOrderVehiclePropagation({
        valuesBefore: [],
        linesAfter: [after(11n, 10n, null)],
      }),
    ).toEqual({ vehicleUpdates: [], lostVehicles: [] });
  });
});

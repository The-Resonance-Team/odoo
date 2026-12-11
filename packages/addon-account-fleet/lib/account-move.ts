// Pure ports of the account_fleet extension of account.move.
// Source: odoo-old/addons/account_fleet/models/account_move.py (pinned
// 67611077d3ee):
//   _compute_service_count                 :14-17
//   _post                                  :19-39
//   _link_bill_origin_to_purchase_orders    :41-67
// Recordsets, the create/unlink, the mail link and message_post stay in the
// caller: these functions only decide values.

import { computeVehicleName } from '@odoo/addon-fleet';

import type { MoveLineDisplayType, MoveType } from '@odoo/addon-account';
import type { VehicleNameValues } from '@odoo/addon-fleet';

import { isTruthyId, uniqueIds } from './shared';

// ---------------------------------------------------------------------------
// _compute_service_count (:14-17)
// ---------------------------------------------------------------------------

/**
 * `_compute_service_count` (:14-17): the number of services linked to the
 * move's lines. `line_ids.vehicle_log_service_ids` is a recordset union, so a
 * service reachable twice counts once.
 */
export function countVehicleLogServices(lineServiceIds: readonly (readonly bigint[])[]): number {
  return uniqueIds(lineServiceIds.flat()).length;
}

// ---------------------------------------------------------------------------
// _post (:19-39)
// ---------------------------------------------------------------------------

/** One `posted.line_ids` record, projected to what the service creation reads. */
export interface ServiceBillLine {
  readonly lineId: bigint;
  readonly moveId: bigint;
  readonly moveType: MoveType;
  readonly displayType: MoveLineDisplayType;
  readonly vehicleId: bigint | null;
  /** `line.vehicle_log_service_ids` is not empty. */
  readonly hasVehicleLogServices: boolean;
  readonly partnerId: bigint | null;
  readonly name: string | null;
}

/**
 * The line filter of `_post` (:28-31): a product line of a vendor bill with a
 * vehicle and no service yet. A refund or a line without a vehicle creates
 * nothing.
 */
export function matchesServiceBillLine(line: ServiceBillLine): boolean {
  return (
    isTruthyId(line.vehicleId) &&
    !line.hasVehicleLogServices &&
    line.moveType === 'in_invoice' &&
    line.displayType === 'product'
  );
}

/** The `fleet.vehicle.log.services` values `_prepare_fleet_log_service` builds. */
export interface FleetLogServiceValues {
  readonly serviceTypeId: bigint;
  readonly vehicleId: bigint | null;
  readonly vendorId: bigint | null;
  readonly description: string | null;
  readonly accountMoveLineId: bigint;
}

/**
 * `_prepare_fleet_log_service` (:111-119): the service of a bill line. The
 * vendor is the line partner and the description the line name; an unset
 * many2one is null (Odoo False).
 */
export function prepareFleetLogService(
  serviceTypeId: bigint,
  line: ServiceBillLine,
): FleetLogServiceValues {
  return {
    serviceTypeId,
    vehicleId: line.vehicleId,
    vendorId: line.partnerId,
    description: line.name,
    accountMoveLineId: line.lineId,
  };
}

export interface ServiceBillPlan {
  readonly services: readonly FleetLogServiceValues[];
}

/**
 * `_post` (:19-39): the services to create once the move is posted. Without
 * the vendor bill service type Odoo returns to the super post and creates
 * nothing. The create and the per-service chatter message are the caller's.
 */
export function planServiceBills(input: {
  readonly vendorBillServiceTypeId: bigint | null;
  readonly lines: readonly ServiceBillLine[];
}): ServiceBillPlan {
  const serviceTypeId = input.vendorBillServiceTypeId;
  if (!isTruthyId(serviceTypeId)) {
    return { services: [] };
  }
  return {
    services: input.lines
      .filter(matchesServiceBillLine)
      .map((line) => prepareFleetLogService(serviceTypeId, line)),
  };
}

// ---------------------------------------------------------------------------
// _link_bill_origin_to_purchase_orders (:41-67)
// ---------------------------------------------------------------------------

/** A product bill line before the purchase order matching. */
export interface BillLineVehicleValues {
  readonly lineId: bigint;
  readonly moveId: bigint;
  readonly productId: bigint | null;
  readonly vehicleId: bigint | null;
}

/** An invoice line after the matching, all display types. */
export interface BillLineAfterMatch {
  readonly lineId: bigint;
  readonly moveId: bigint;
  readonly productId: bigint | null;
  readonly displayType: MoveLineDisplayType;
  readonly vehicleId: bigint | null;
}

export interface VehicleUpdate {
  readonly lineId: bigint;
  /** null clears the vehicle, like assigning an empty recordset. */
  readonly vehicleId: bigint | null;
}

export interface LostVehicles {
  readonly moveId: bigint;
  readonly vehicleIds: readonly bigint[];
}

export interface PurchaseOrderVehiclePlan {
  readonly vehicleUpdates: readonly VehicleUpdate[];
  readonly lostVehicles: readonly LostVehicles[];
}

/**
 * `_link_bill_origin_to_purchase_orders` (:41-67): after the bill lines
 * matched with purchase orders were replaced by the order lines, give the
 * vehicles of the replaced lines back to the new ones. A product whose
 * replaced lines shared one vehicle (empty vehicles included) transfers it;
 * when a product is ambiguous the line keeps no vehicle. The lost vehicles of
 * each move are the ones no new line carries after the transfer.
 *
 * Odoo iterates a set of replaced line ids, so the move order is arbitrary;
 * the port keeps the first occurrence order of `valuesBefore`. Odoo cases
 * (cross-addon): purchase_edi_ubl_bis3 test_account_move_import.py
 * test_po_total_match_keeps_imported_vehicles, test_po_total_match_keeps_single_vehicle,
 * test_po_total_match_ambiguous_vehicle_not_set.
 */
export function planPurchaseOrderVehiclePropagation(input: {
  readonly valuesBefore: readonly BillLineVehicleValues[];
  readonly linesAfter: readonly BillLineAfterMatch[];
}): PurchaseOrderVehiclePlan {
  const beforeIds = new Set(input.valuesBefore.map((line) => line.lineId));
  const afterIds = new Set(input.linesAfter.map((line) => line.lineId));

  const vehiclesPerProductPerMove = new Map<bigint, Map<bigint | null, Set<bigint | null>>>();
  for (const line of input.valuesBefore) {
    if (afterIds.has(line.lineId)) {
      continue;
    }
    let byProduct = vehiclesPerProductPerMove.get(line.moveId);
    if (!byProduct) {
      byProduct = new Map();
      vehiclesPerProductPerMove.set(line.moveId, byProduct);
    }
    let vehicles = byProduct.get(line.productId);
    if (!vehicles) {
      vehicles = new Set();
      byProduct.set(line.productId, vehicles);
    }
    vehicles.add(line.vehicleId);
  }

  const vehicleUpdates: VehicleUpdate[] = [];
  const lostVehicles: LostVehicles[] = [];
  for (const [moveId, byProduct] of vehiclesPerProductPerMove) {
    const allVehicles: (bigint | null)[] = [];
    for (const vehicles of byProduct.values()) {
      for (const vehicleId of vehicles) {
        if (!allVehicles.includes(vehicleId)) {
          allVehicles.push(vehicleId);
        }
      }
    }
    if (!allVehicles.some((vehicleId) => isTruthyId(vehicleId))) {
      continue;
    }

    const newLines = input.linesAfter.filter(
      (line) =>
        line.moveId === moveId && line.displayType === 'product' && !beforeIds.has(line.lineId),
    );
    const updatedVehicleByLine = new Map<bigint, bigint | null>();
    for (const line of newLines) {
      let vehicles = byProduct.get(line.productId);
      if (!vehicles || vehicles.size === 0) {
        vehicles = new Set(allVehicles);
      }
      if (vehicles.size === 1) {
        const [vehicleId] = vehicles;
        const nextVehicleId = vehicleId ?? null;
        vehicleUpdates.push({ lineId: line.lineId, vehicleId: nextVehicleId });
        updatedVehicleByLine.set(line.lineId, nextVehicleId);
      }
    }

    const carried = new Set<bigint>();
    for (const line of newLines) {
      const vehicleId = updatedVehicleByLine.has(line.lineId)
        ? updatedVehicleByLine.get(line.lineId)
        : line.vehicleId;
      if (isTruthyId(vehicleId)) {
        carried.add(vehicleId);
      }
    }
    const lost = allVehicles.filter(
      (vehicleId): vehicleId is bigint => isTruthyId(vehicleId) && !carried.has(vehicleId),
    );
    if (lost.length > 0) {
      lostVehicles.push({ moveId, vehicleIds: lost });
    }
  }
  return { vehicleUpdates, lostVehicles };
}

/** English standard list pattern of babel's `format_list` (locale-dependent in Odoo). */
function formatList(items: readonly string[]): string {
  if (items.length === 0) {
    return '';
  }
  if (items.length === 1) {
    return items[0] ?? '';
  }
  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/**
 * The message of `_link_bill_origin_to_purchase_orders` (:62-66): the display
 * names of the lost vehicles in a list. The vehicle display name is the fleet
 * vehicle name (addon-fleet `computeVehicleName`); `format_list` is
 * locale-dependent in Odoo and only the English pattern is reproduced here.
 */
export function formatLostVehiclesMessage(vehicles: readonly VehicleNameValues[]): string {
  const names = vehicles.map((vehicle) => computeVehicleName(vehicle));
  return `Some vehicles could not be matched when updating the bill from the matched purchase order: ${formatList(names)}`;
}

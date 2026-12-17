// Pure ports of the stock_fleet extensions of stock.picking.batch.
// Source: odoo-old/addons/stock_fleet/models/stock_picking_batch.py (pinned
// 67611077d3ee), lines cited per function.
// Recordset relations are already-resolved values; the ORM writes, the create
// and write hooks and the ordering side effects stay in the caller.

const HOUR_MS = 3_600_000;

/**
 * `_compute_end_date` (:34-38): an unset end date, or one before the
 * scheduled date, becomes the scheduled date plus one hour (unset when there
 * is no scheduled date). Dates are plain Date values.
 */
export function computeBatchEndDate(input: {
  readonly endDate: Date | null;
  readonly scheduledDate: Date | null;
}): Date | null {
  if (input.endDate && (!input.scheduledDate || input.endDate >= input.scheduledDate)) {
    return input.endDate;
  }
  if (!input.scheduledDate) return null;
  return new Date(input.scheduledDate.getTime() + HOUR_MS);
}

/** `_compute_vehicle_category_id` (:40-43): the vehicle's category is copied. */
export function computeVehicleCategoryId(vehicleCategoryId: bigint | null): bigint | null {
  return vehicleCategoryId;
}

export interface DockIdInput {
  /** batch.picking_type_id != batch._origin.picking_type_id. */
  readonly pickingTypeChanged: boolean;
  readonly currentDockId: bigint | null;
  /** Every picking's location_id, in recordset order. */
  readonly pickingLocationIds: readonly bigint[];
  readonly allowedDockIds: readonly bigint[];
}

/**
 * `_compute_dock_id` (:45-51): a changed picking type clears the dock, then a
 * batch whose pickings all share one location that is an allowed dock takes it.
 */
export function computeDockId(input: DockIdInput): bigint | null {
  let dockId = input.currentDockId;
  if (input.pickingTypeChanged && dockId) dockId = null;
  const uniqueLocations = [...new Set(input.pickingLocationIds)];
  if (
    input.pickingLocationIds.length > 0 &&
    uniqueLocations.length === 1 &&
    input.allowedDockIds.includes(uniqueLocations[0])
  ) {
    dockId = uniqueLocations[0];
  }
  return dockId;
}

/** `_compute_driver_id` (:59-62): the vehicle's driver is copied. */
export function computeDriverId(vehicleDriverId: bigint | null): bigint | null {
  return vehicleDriverId;
}

export interface CapacityPercentageInput {
  readonly estimatedShippingWeight: number;
  readonly weightCapacity: number;
  readonly estimatedShippingVolume: number;
  readonly volumeCapacity: number;
}

export interface CapacityPercentage {
  /** null is Odoo False: no capacity, no percentage. */
  readonly usedWeightPercentage: number | null;
  readonly usedVolumePercentage: number | null;
}

/**
 * `_compute_capacity_percentage` (:64-73): each used percentage is
 * `100 * load / capacity`, or False when the capacity is zero.
 */
export function computeCapacityPercentage(input: CapacityPercentageInput): CapacityPercentage {
  return {
    usedWeightPercentage: input.weightCapacity
      ? 100 * (input.estimatedShippingWeight / input.weightCapacity)
      : null,
    usedVolumePercentage: input.volumeCapacity
      ? 100 * (input.estimatedShippingVolume / input.volumeCapacity)
      : null,
  };
}

export interface BatchPickingZip {
  readonly pickingId: bigint;
  readonly zip: string | null;
}

export interface BatchPickingSequence {
  readonly pickingId: bigint;
  readonly batchSequence: number;
}

/**
 * `order_on_zip` (:91-94): the pickings are stably sorted by zip (an unset
 * zip is the empty string) and numbered from zero.
 */
export function orderPickingsOnZip(pickings: readonly BatchPickingZip[]): BatchPickingSequence[] {
  return [...pickings]
    .sort((left, right) => {
      const leftZip = left.zip ?? '';
      const rightZip = right.zip ?? '';
      return leftZip < rightZip ? -1 : leftZip > rightZip ? 1 : 0;
    })
    .map((picking, index) => ({ pickingId: picking.pickingId, batchSequence: index }));
}

export type DockMovePlan =
  | { readonly kind: 'reset' }
  | {
      readonly kind: 'write';
      readonly field: 'location_dest_id' | 'location_id';
      readonly value: bigint;
      readonly moveIds: readonly bigint[];
    };

/**
 * `_set_moves_destination_to_dock` (:97-104): without a dock the pickings
 * reset their locations; an internal or incoming operation type writes the
 * dock as destination, any other type as source.
 */
export function planMovesDestinationToDock(input: {
  readonly dockId: bigint | null;
  readonly pickingTypeCode: string | null;
  readonly moveIds: readonly bigint[];
}): DockMovePlan {
  if (!input.dockId) return { kind: 'reset' };
  const field =
    input.pickingTypeCode === 'internal' || input.pickingTypeCode === 'incoming'
      ? 'location_dest_id'
      : 'location_id';
  return { kind: 'write', field, value: input.dockId, moveIds: input.moveIds };
}

/**
 * `_get_merged_batch_vals` (:106-113): the merged batch keeps the vehicle and
 * dock of the batch being merged. Odoo writes `record.id`, False when empty.
 */
export function computeMergedBatchVals(input: {
  readonly baseVals: Readonly<Record<string, unknown>>;
  readonly vehicleId: bigint | null;
  readonly dockId: bigint | null;
}): Record<string, unknown> {
  return { ...input.baseVals, vehicle_id: input.vehicleId, dock_id: input.dockId };
}

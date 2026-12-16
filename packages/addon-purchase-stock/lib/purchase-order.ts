// Pure ports of Odoo 20 purchase_stock purchase.order computes and decisions.
// Source: odoo-old/addons/purchase_stock/models/purchase_order.py
//   _compute_effective_date   :48-52
//   _compute_is_shipped       :54-60
//   _compute_receipt_status   :62-71
//   _compute_dest_address_id  :77-79
//   _compute_date_promised    :81-88
//   _onchange_date_promised   :90-93
//   _onchange_company_id      :95-98
//   retrieve_dashboard        :274-297
//   _get_destination_location :355-359
//   _get_final_location_record:361-372
//   _get_picking_type        :378-384
//   _create_picking sequence :392-415
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. Dates are JavaScript Dates; Odoo's False is null.

import type { PickingState } from '@odoo/addon-stock';
import { floatRepr } from '@odoo/pkg-tax';

export interface PickingFacts {
  readonly state: PickingState;
  /** picking.location_dest_id.usage. */
  readonly locationDestUsage: string;
  readonly dateDone: Date | null;
}

/**
 * _compute_effective_date (purchase_order.py:48-52): the latest completion
 * date of the done receipts that do not return goods to a supplier.
 */
export function computeEffectiveDate(pickings: readonly PickingFacts[]): Date | null {
  let effectiveDate: Date | null = null;
  for (const picking of pickings) {
    if (picking.state !== 'done' || picking.locationDestUsage === 'supplier' || !picking.dateDone) {
      continue;
    }
    if (!effectiveDate || picking.dateDone.getTime() > effectiveDate.getTime()) {
      effectiveDate = picking.dateDone;
    }
  }
  return effectiveDate;
}

/**
 * _compute_is_shipped (purchase_order.py:54-60): an order with at least one
 * receipt is shipped when every receipt is done or cancelled.
 */
export function computeIsShipped(pickings: readonly Pick<PickingFacts, 'state'>[]): boolean {
  return (
    pickings.length > 0 &&
    pickings.every((picking) => picking.state === 'done' || picking.state === 'cancel')
  );
}

export type ReceiptStatus = 'full' | 'partial' | 'pending';

/**
 * _compute_receipt_status (purchase_order.py:62-71): no receipt (or only
 * cancelled ones) has no status; all done/cancelled is full, any done is
 * partial and anything else is pending.
 */
export function computeReceiptStatus(
  pickings: readonly Pick<PickingFacts, 'state'>[],
): ReceiptStatus | null {
  if (pickings.length === 0 || pickings.every((picking) => picking.state === 'cancel')) return null;
  if (pickings.every((picking) => picking.state === 'done' || picking.state === 'cancel'))
    return 'full';
  if (pickings.some((picking) => picking.state === 'done')) return 'partial';
  return 'pending';
}

/**
 * _compute_dest_address_id (purchase_order.py:77-79): the delivery address is
 * only meaningful when the operation type does not deliver to a customer.
 */
export function computeDestAddressId(input: {
  readonly pickingTypeDestUsage: string;
  readonly destAddressId: bigint | null;
}): bigint | null {
  return input.pickingTypeDestUsage === 'customer' ? input.destAddressId : null;
}

export interface PromisedLine {
  readonly displayType?: string | null;
  readonly datePromised: Date | null;
}

/**
 * _compute_date_promised (purchase_order.py:81-88): on a confirmed or
 * cancelled order the promised date is the earliest promised date of the
 * product lines; any other state has none.
 */
export function computeDatePromised(input: {
  readonly state: string;
  readonly lines: readonly PromisedLine[];
}): Date | null {
  if (input.state !== 'purchase' && input.state !== 'cancel') return null;
  let promised: Date | null = null;
  for (const line of input.lines) {
    if (line.displayType || !line.datePromised) continue;
    if (!promised || line.datePromised.getTime() < promised.getTime()) promised = line.datePromised;
  }
  return promised;
}

/**
 * _onchange_date_promised (purchase_order.py:90-93): setting the order promise
 * copies it to every product line; a cleared date changes nothing.
 */
export function applyDatePromisedOnchange<T extends PromisedLine>(
  lines: readonly T[],
  datePromised: Date | null,
): T[] {
  if (!datePromised) return [...lines];
  return lines.map((line) => (line.displayType ? line : { ...line, datePromised }));
}

export interface PickingTypeCompanyInput {
  readonly hasPickingType: boolean;
  readonly pickingTypeCode: string;
  /** picking_type_id.warehouse_id; null when the type is not tied to one. */
  readonly warehouseId: bigint | null;
  /** picking_type_id.warehouse_id.company_id. */
  readonly warehouseCompanyId: bigint | null;
  readonly companyId: bigint;
}

/**
 * _onchange_company_id (purchase_order.py:95-98): changing the company resets
 * the operation type unless it is an incoming one of that company (or a
 * company-less one).
 */
export function shouldResetPickingType(input: PickingTypeCompanyInput): boolean {
  if (!input.hasPickingType || input.pickingTypeCode !== 'incoming') return true;
  if (input.warehouseId === null) return false;
  return input.warehouseCompanyId !== input.companyId;
}

export interface DashboardPurchase {
  readonly effectiveDate: Date | null;
  readonly datePromised: Date;
  readonly userId: bigint;
}

export interface DashboardOtd {
  /** retrieve_dashboard's result.global.otd, formatted with float_repr(..., 0). */
  readonly global: string;
  /** retrieve_dashboard's result.my.otd. */
  readonly mine: string;
}

function formatPercent(value: number): string {
  return `${floatRepr(value, 0)} %`;
}

/**
 * retrieve_dashboard (purchase_order.py:274-297), on-time delivery part: a
 * purchase is on time when it has an effective date no later than its promised
 * date. With no purchase the rate is 100; with no purchase of the user the
 * personal rate is 100.
 */
export function computeDashboardOtd(
  purchases: readonly DashboardPurchase[],
  currentUserId: bigint,
): DashboardOtd {
  let onTimeCount = 0;
  let myPurchaseCount = 0;
  let myOnTimeCount = 0;
  for (const purchase of purchases) {
    const mine = purchase.userId === currentUserId;
    if (mine) myPurchaseCount += 1;
    if (!purchase.effectiveDate) continue;
    if (
      purchase.effectiveDate.toISOString().slice(0, 10) >
      purchase.datePromised.toISOString().slice(0, 10)
    ) {
      continue;
    }
    onTimeCount += 1;
    if (mine) myOnTimeCount += 1;
  }
  const global = purchases.length ? (onTimeCount / purchases.length) * 100 : 100;
  const mine = myPurchaseCount ? (myOnTimeCount / myPurchaseCount) * 100 : 100;
  return { global: formatPercent(global), mine: formatPercent(mine) };
}

export interface DestinationLocationInput {
  readonly destAddressId: bigint | null;
  readonly pickingTypeCode: string;
  /** dest_address_id.property_stock_customer.id. */
  readonly customerLocationId: bigint | null;
  readonly defaultDestLocationId: bigint | null;
}

/**
 * _get_destination_location (purchase_order.py:355-359): a dropship order
 * delivers to the customer location of its address; otherwise the operation
 * type's default destination is used.
 */
export function getDestinationLocation(input: DestinationLocationInput): bigint | null {
  if (input.destAddressId && input.pickingTypeCode === 'dropship') return input.customerLocationId;
  return input.defaultDestLocationId;
}

export interface FinalLocationInput {
  readonly pickingTypeCode: string;
  readonly destAddressId: bigint | null;
  readonly customerLocationId: bigint | null;
  readonly defaultDestLocationId: bigint | null;
  readonly warehouseStockLocationId: bigint | null;
  /** stock.location.location_id by id, to resolve _child_of. */
  readonly locationParentById: ReadonlyMap<bigint, bigint | null>;
}

function isChildOf(
  id: bigint,
  parentId: bigint,
  parentById: ReadonlyMap<bigint, bigint | null>,
): boolean {
  const seen = new Set<bigint>();
  let current: bigint | null = id;
  while (current !== null && !seen.has(current)) {
    if (current === parentId) return true;
    seen.add(current);
    current = parentById.get(current) ?? null;
  }
  return false;
}

/**
 * _get_final_location_record (purchase_order.py:361-372): a dropship order
 * ends at the address customer location or the operation type destination; a
 * regular order keeps the destination when it is inside the warehouse stock
 * location, else falls back to the warehouse stock location.
 */
export function selectFinalLocation(input: FinalLocationInput): bigint | null {
  if (input.pickingTypeCode === 'dropship') {
    return input.destAddressId ? input.customerLocationId : input.defaultDestLocationId;
  }
  const stockLocationId = input.warehouseStockLocationId;
  const defaultDestId = input.defaultDestLocationId;
  if (
    defaultDestId &&
    (!stockLocationId || isChildOf(defaultDestId, stockLocationId, input.locationParentById))
  ) {
    return defaultDestId;
  }
  return stockLocationId;
}

export interface PickingTypeCandidate {
  readonly id: bigint;
  readonly code: string;
  readonly warehouseId: bigint | null;
  readonly warehouseCompanyId: bigint | null;
  readonly active: boolean;
}

/**
 * _get_picking_type (purchase_order.py:378-384): the first incoming operation
 * type of the company, else the first company-less one, else the first
 * company-less one even when archived. Candidates are in Odoo search order.
 */
export function selectPickingType(
  candidates: readonly PickingTypeCandidate[],
  companyId: bigint,
): bigint | null {
  const incoming = candidates.filter((candidate) => candidate.code === 'incoming');
  const companyType = incoming.find(
    (candidate) => candidate.active && candidate.warehouseCompanyId === companyId,
  );
  if (companyType) return companyType.id;
  const sharedType = incoming.find(
    (candidate) => candidate.active && candidate.warehouseId === null,
  );
  if (sharedType) return sharedType.id;
  return incoming.find((candidate) => candidate.warehouseId === null)?.id ?? null;
}

/**
 * _create_picking (purchase_order.py:392-415), sequence part: the confirmed
 * moves are sorted by date and numbered 5, 10, 15, ... Returns the sequence by
 * original move index.
 */
export function computeMoveSequences(dates: readonly Date[]): number[] {
  const order = dates.map((date, index) => ({ date, index }));
  order.sort(
    (left, right) => left.date.getTime() - right.date.getTime() || left.index - right.index,
  );
  const sequences = new Array<number>(dates.length).fill(0);
  order.forEach((entry, position) => {
    sequences[entry.index] = (position + 1) * 5;
  });
  return sequences;
}

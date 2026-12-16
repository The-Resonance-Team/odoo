// Pure ports of the Odoo 20 sale_stock extensions of sale.order.
// Source: odoo-old/addons/sale_stock/models/sale_order.py (pinned
// 67611077d3ee). These functions decide values only: recordsets, searches,
// writes and the translated warnings stay in the caller.

import { CONSU_QTY_DELIVERED_METHOD } from './sale-order-line';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// _compute_effective_date (:70-75)
// ---------------------------------------------------------------------------

export interface PickingDateFields {
  /** stock.picking.state. */
  readonly state: string;
  /** stock.picking.location_dest_id.usage. */
  readonly locationDestUsage: string;
  readonly dateDone: Date | null;
}

/**
 * _compute_effective_date (sale_order.py:70-75): the earliest done date of the
 * pickings that are done and deliver to a customer location; null when there
 * is none, like Odoo's min(..., default=False).
 */
export function computeEffectiveDate(pickings: readonly PickingDateFields[]): Date | null {
  const times = pickings
    .filter((picking) => picking.state === 'done' && picking.locationDestUsage === 'customer')
    .map((picking) => picking.dateDone)
    .filter((date): date is Date => date !== null)
    .map((date) => date.getTime());
  return times.length === 0 ? null : new Date(Math.min(...times));
}

// ---------------------------------------------------------------------------
// _compute_delivery_status (:77-96)
// ---------------------------------------------------------------------------

export type DeliveryStatus = 'full' | 'partial' | 'started' | 'pending';

export interface DeliveryStatusLine {
  /** sale.order.line.qty_delivered_method. */
  readonly qtyDeliveredMethod: string;
  /** line.product_uom_id.is_zero(line.qty_delivered). */
  readonly qtyDeliveredIsZero: boolean;
}

export interface DeliveryStatusInput {
  readonly pickingStates: readonly string[];
  readonly lines: readonly DeliveryStatusLine[];
}

/**
 * _compute_delivery_status (sale_order.py:77-96): no picking, or every picking
 * finished without any stock-delivered line, gives false; every picking
 * finished gives 'full'; a done picking with a delivered stock line gives
 * 'partial'; a done picking alone gives 'started'; otherwise 'pending'.
 */
export function computeDeliveryStatus(input: DeliveryStatusInput): DeliveryStatus | null {
  const allFinished = input.pickingStates.every((state) => state === 'done' || state === 'cancel');
  const anyDone = input.pickingStates.some((state) => state === 'done');
  const anyStockDelivered = input.lines.some(
    (line) => line.qtyDeliveredMethod === CONSU_QTY_DELIVERED_METHOD && !line.qtyDeliveredIsZero,
  );
  if (input.pickingStates.length === 0) return null;
  if (allFinished && !anyStockDelivered) return null;
  if (allFinished) return 'full';
  if (anyDone && anyStockDelivered) return 'partial';
  if (anyDone) return 'started';
  return 'pending';
}

// ---------------------------------------------------------------------------
// _compute_late_availability (:102-107) and _search_late_availability (:114-121)
// ---------------------------------------------------------------------------

export interface LateAvailabilityPicking {
  /** stock.picking.products_availability_state. */
  readonly productsAvailabilityState: string | null;
}

/**
 * _compute_late_availability (sale_order.py:102-107): any of the order's
 * pickings is late.
 */
export function computeLateAvailability(pickings: readonly LateAvailabilityPicking[]): boolean {
  return pickings.some((picking) => picking.productsAvailabilityState === 'late');
}

/** One search domain term, like Odoo's tuple domain: field, operator, value. */
export type DomainTerm = readonly [string, string, unknown];

export interface LateAvailabilitySearchPicking {
  readonly id: bigint;
  /** stock.picking.sale_id. */
  readonly saleId: bigint | null;
  readonly productsAvailabilityState: string | null;
}

/**
 * _search_late_availability (sale_order.py:114-121): only a boolean value with
 * '=' or '!=' is searchable (null is Odoo's NotImplemented); the order is
 * matched when one of its pickings has a sale and a 'late' availability state
 * for '=', or any other state for '!='. Odoo ignores the boolean's value and
 * always compares the state with 'late', which this reproduces. Odoo returns
 * [('picking_ids', 'in', sub_query)].
 */
export function searchLateAvailability(
  operator: string,
  value: unknown,
  pickings: readonly LateAvailabilitySearchPicking[],
): readonly DomainTerm[] | null {
  if ((operator !== '=' && operator !== '!=') || typeof value !== 'boolean') return null;
  const matching = pickings
    .filter((picking) => picking.saleId !== null)
    .filter((picking) =>
      operator === '='
        ? picking.productsAvailabilityState === 'late'
        : picking.productsAvailabilityState !== 'late',
    )
    .map((picking) => picking.id);
  return [['picking_ids', 'in', matching]];
}

// ---------------------------------------------------------------------------
// _select_expected_date (:123-126) and _compute_delivery_date (:109-112)
// ---------------------------------------------------------------------------

/**
 * _select_expected_date (sale_order.py:123-126): the direct shipping policy
 * keeps sale's minimum expected date, any other policy takes the maximum.
 * Null for an empty list, like Odoo's min/max over an empty list raising.
 */
export function selectExpectedDate(
  pickingPolicy: string,
  expectedDates: readonly Date[],
): Date | null {
  if (expectedDates.length === 0) return null;
  const times = expectedDates.map((date) => date.getTime());
  return new Date(pickingPolicy === 'direct' ? Math.min(...times) : Math.max(...times));
}

/**
 * _compute_delivery_date (sale_order.py:109-112): the effective date replaces
 * the computed delivery date when it exists.
 */
export function computeDeliveryDate(
  effectiveDate: Date | null,
  currentDeliveryDate: Date | null,
): Date | null {
  return effectiveDate ?? currentDeliveryDate;
}

// ---------------------------------------------------------------------------
// _onchange_partner_shipping_id (:227-239)
// ---------------------------------------------------------------------------

export interface ShippingPartnerPicking {
  readonly state: string;
  readonly partnerId: bigint | null;
  readonly name: string;
}

export interface ShippingPartnerWarning {
  readonly pickingNames: readonly string[];
}

/**
 * _onchange_partner_shipping_id (sale_order.py:227-239): the pickings not yet
 * done or cancelled whose partner differs from the new shipping partner make
 * the warning. The translated title and message are the caller's.
 */
export function computePartnerShippingWarning(
  pickings: readonly ShippingPartnerPicking[],
  partnerShippingId: bigint | null,
): ShippingPartnerWarning | null {
  const impacted = pickings.filter(
    (picking) =>
      picking.state !== 'done' &&
      picking.state !== 'cancel' &&
      picking.partnerId !== partnerShippingId,
  );
  return impacted.length === 0 ? null : { pickingNames: impacted.map((picking) => picking.name) };
}

// ---------------------------------------------------------------------------
// _update_delivery_partner_company (:261-269)
// ---------------------------------------------------------------------------

export interface DeliveryPartnerCompanyInput {
  /** (partner_shipping_id | parent_id).company_id. */
  readonly partnerCompanyId: bigint | null;
  /** warehouse_id.company_id of the order. */
  readonly warehouseCompanyId: bigint | null;
}

/**
 * _update_delivery_partner_company (sale_order.py:261-269): a delivery partner
 * bound to another company than the warehouse is made company-less so the
 * cross-company delivery can use it. Returns whether the caller must write
 * company_id = false.
 */
export function shouldClearDeliveryPartnerCompany(input: DeliveryPartnerCompanyInput): boolean {
  return input.partnerCompanyId !== null && input.partnerCompanyId !== input.warehouseCompanyId;
}

// ---------------------------------------------------------------------------
// _is_portal_return_allowed (:271-281)
// ---------------------------------------------------------------------------

export interface PortalReturnInput {
  /** company.allow_spontaneous_returns. */
  readonly allowSpontaneousReturns: boolean;
  readonly state: string;
  readonly effectiveDate: Date | null;
  /** fields.Datetime.now(). */
  readonly now: Date;
  readonly returnValidityDays: number;
}

/**
 * _is_portal_return_allowed (sale_order.py:271-281): returns are allowed when
 * the company allows spontaneous returns, the order is confirmed, has an
 * effective date, and that date is within the validity window.
 */
export function isPortalReturnAllowed(input: PortalReturnInput): boolean {
  if (!input.allowSpontaneousReturns || input.state !== 'sale' || input.effectiveDate === null) {
    return false;
  }
  const oldestAllowed = input.now.getTime() - input.returnValidityDays * MILLISECONDS_PER_DAY;
  return input.effectiveDate.getTime() >= oldestAllowed;
}

// ---------------------------------------------------------------------------
// _prepare_invoice (:312-315)
// ---------------------------------------------------------------------------

/**
 * _prepare_invoice (sale_order.py:312-315): the invoice delivery date is the
 * order's effective date; Odoo additionally converts it to the user's
 * timezone (context_timestamp), which is the caller's.
 */
export function computeInvoiceDeliveryDate(effectiveDate: Date | null): Date | null {
  return effectiveDate;
}

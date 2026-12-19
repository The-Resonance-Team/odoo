// Pure ports of event_booth_sale's sale.order.line extensions.
// Source: odoo-old/addons/event_booth_sale/models/sale_order_line.py (pinned
// 67611077d3ee):
//   _compute_event_booth_pending_ids :22-25
//   _inverse_event_booth_pending_ids :27-43
//   _search_event_booth_pending_ids  :45-51
//   _check_event_booth_registration_ids :53-56
//   _onchange_product_id_booth      :58-62
//   _onchange_event_id_booth        :64-68
//   _compute_name                   :70-76 (a compute dependency, no behavior)
// _update_event_booths (:78-89) is in lib/booth-update.ts; the multiline
// description (:91-94) and _get_display_price (:96-106) are in
// lib/line-display.ts. Creates, unlinks and searches stay in the caller.

import { NEGATIVE_DOMAIN_OPERATORS } from './domain';

import type { BoothDomain, DomainLeaf } from './domain';

/**
 * `_compute_event_booth_pending_ids` (sale_order_line.py:22-25): the booths of
 * the line's registrations. Odoo maps a one2many to a recordset, which drops
 * duplicates; its order is documented as arbitrary and first appearance is
 * kept here.
 */
export function computeEventBoothPendingIds(
  registrationBoothIds: readonly bigint[],
): readonly bigint[] {
  const ids: bigint[] = [];
  for (const id of registrationBoothIds) {
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** One existing event.booth.registration of a sale order line. */
export interface BoothRegistrationLine {
  readonly id: bigint;
  readonly eventBoothId: bigint;
}

/** The values of one created registration. */
export interface BoothRegistrationCreateValues {
  readonly event_booth_id: bigint;
  readonly sale_order_line_id: bigint;
  /** order_id.partner_id, False when empty (null here). */
  readonly partner_id: bigint | null;
}

/** The unlink and create the inverse performs, as data. */
export interface BoothRegistrationSyncPlan {
  readonly unlinkRegistrationIds: readonly bigint[];
  readonly createValues: readonly BoothRegistrationCreateValues[];
}

export interface BoothRegistrationSyncInput {
  readonly saleOrderLineId: bigint;
  readonly partnerId: bigint | null;
  readonly existingRegistrations: readonly BoothRegistrationLine[];
  readonly selectedBoothIds: readonly bigint[];
}

/**
 * `_inverse_event_booth_pending_ids` (sale_order_line.py:27-43): registrations
 * of de-selected booths are unlinked, and selected booths without one get a
 * registration for the order partner. Odoo computes the difference on
 * recordsets, so the selected order is kept.
 */
export function planBoothRegistrationSync(
  input: BoothRegistrationSyncInput,
): BoothRegistrationSyncPlan {
  const selected = new Set(input.selectedBoothIds);
  const existingBoothIds = new Set(
    input.existingRegistrations.map((registration) => registration.eventBoothId),
  );
  return {
    unlinkRegistrationIds: input.existingRegistrations
      .filter((registration) => !selected.has(registration.eventBoothId))
      .map((registration) => registration.id),
    createValues: input.selectedBoothIds
      .filter((boothId) => !existingBoothIds.has(boothId))
      .map((boothId) => ({
        event_booth_id: boothId,
        sale_order_line_id: input.saleOrderLineId,
        partner_id: input.partnerId,
      })),
  };
}

/**
 * `_search_event_booth_pending_ids` (sale_order_line.py:45-51): a negative
 * operator is NotImplemented (null); otherwise the registration booth matches,
 * and for `in` values containing False also the lines without registration.
 * The domain is Odoo's prefix notation, the OR serialized as `'|'`.
 */
export function searchEventBoothPendingIds(operator: string, value: unknown): BoothDomain | null {
  if (NEGATIVE_DOMAIN_OPERATORS.has(operator)) return null;

  const condition: DomainLeaf = ['event_booth_registration_ids.event_booth_id', operator, value];
  if (operator === 'in' && Array.isArray(value) && value.includes(false)) {
    return ['|', condition, ['event_booth_registration_ids', '=', false]];
  }
  return [condition];
}

/**
 * `_check_event_booth_registration_ids` (sale_order_line.py:53-56): all the
 * registrations of one line must belong to a single event. Returns the
 * ValidationError message, or null; raising is the caller's.
 */
export function checkSingleEventRegistrations(boothEventIds: readonly bigint[]): string | null {
  if (new Set(boothEventIds).size > 1) {
    return 'Registrations from the same Order Line must belong to a single event.';
  }
  return null;
}

export interface OnchangeProductIdBoothInput {
  readonly eventId: bigint | null;
  readonly productId: bigint | null;
  /** event_booth_pending_ids.product_id.ids. */
  readonly pendingBoothProductIds: readonly bigint[];
}

/**
 * `_onchange_product_id_booth` (sale_order_line.py:58-62): with an event set,
 * a missing product or one not sold by any pending booth clears the event;
 * otherwise the event is kept.
 */
export function onchangeProductIdBooth(input: OnchangeProductIdBoothInput): bigint | null {
  if (
    input.eventId !== null &&
    (input.productId === null || !input.pendingBoothProductIds.includes(input.productId))
  ) {
    return null;
  }
  return input.eventId;
}

export interface OnchangeEventIdBoothInput {
  readonly eventId: bigint | null;
  readonly pendingBoothIds: readonly bigint[];
  /** event_booth_pending_ids.event_id.ids. */
  readonly pendingBoothEventIds: readonly bigint[];
}

/**
 * `_onchange_event_id_booth` (sale_order_line.py:64-68): the pending booths are
 * cleared when there are some and the line's event is empty or not equal to
 * their event set (Odoo compares recordsets by id set). Returns the pending
 * booth ids after the onchange, empty when cleared.
 */
export function onchangeEventIdBooth(input: OnchangeEventIdBoothInput): readonly bigint[] {
  if (input.pendingBoothIds.length === 0) return input.pendingBoothIds;
  const pendingEventIds = new Set(input.pendingBoothEventIds);
  const sameEvent =
    input.eventId !== null && pendingEventIds.size === 1 && pendingEventIds.has(input.eventId);
  return sameEvent ? input.pendingBoothIds : [];
}

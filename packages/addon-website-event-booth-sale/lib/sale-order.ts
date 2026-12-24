// Pure ports of the website_event_booth_sale sale order extensions.
// Source: odoo-old/addons/website_event_booth_sale/models/sale_order.py
// (pinned 67611077d3ee):
//   _cart_find_product_line           :11-23
//   _verify_updated_quantity          :25-30
//   _prepare_order_line_values        :32-61
//   _prepare_order_line_update_values :65-88
// The ORM, the recordsets and the parent methods stay in the caller.

/** One cart line as the booth filter sees it. */
export interface CartLineBooths {
  readonly lineId: number;
  /** Ids of the booths already pending on the line. */
  readonly pendingBoothIds: readonly number[];
}

/**
 * `_cart_find_product_line` (:11-23): the parent already matched the usual
 * product/uom criteria; when booths are requested, keep only the lines that
 * already contain one of them, so the requested booths overwrite the old
 * ones instead of being registered twice. No booth requested leaves the
 * parent lines untouched.
 */
export function filterCartLinesByPendingBooths<T extends CartLineBooths>(
  lines: readonly T[],
  eventBoothPendingIds?: readonly number[] | null,
): T[] {
  if (!eventBoothPendingIds?.length) {
    return [...lines];
  }
  return lines.filter((line) =>
    line.pendingBoothIds.some((boothId) => eventBoothPendingIds.includes(boothId)),
  );
}

export interface BoothQuantityUpdate {
  /** `product.service_tracking` of the product being added. */
  readonly serviceTracking: string | false | null | undefined;
  readonly newQty: number;
}

export interface BoothQuantityResult {
  /** Quantity kept on the line. */
  readonly quantity: number;
  /** Odoo UserError text, shown as a cart warning. */
  readonly warning: string;
}

/**
 * `_verify_updated_quantity` (:25-30): an event booth product stays at one
 * unit and warns when more is requested. Odoo returns the pair instead of
 * raising, and delegates every other product to the parent: the port returns
 * null when the caller must run its own check.
 */
export function verifyBoothQuantityUpdate(input: BoothQuantityUpdate): BoothQuantityResult | null {
  if (input.serviceTracking === 'event_booth' && input.newQty > 1) {
    return {
      quantity: 1,
      warning: 'You cannot manually change the quantity of an Event Booth product.',
    };
  }
  return null;
}

/** The fields of one `event.booth` the order line values read. */
export interface BoothRef {
  readonly id: number;
  /** `event.booth.product_id`. */
  readonly productId: number;
  /** `event.booth.event_id`. */
  readonly eventId: number;
}

/**
 * One x2many command. Odoo's `Command.create(values)` is `(0, 0, values)` and
 * `Command.delete(id)` is `(2, id)`; the port keeps the operation and its
 * payload instead of the magic tuple.
 */
export type BoothRegistrationCommand =
  | { readonly operation: 'create'; readonly values: Record<string, unknown> }
  | { readonly operation: 'delete'; readonly id: number };

export type BoothLineValuesResult =
  | { readonly ok: true; readonly values: Record<string, unknown> }
  | { readonly ok: false; readonly error: string };

export interface BoothOrderLineValuesInput {
  /** Product being added to the cart. */
  readonly productId: number;
  /** Booths browsed from `event_booth_pending_ids`; an empty list means none. */
  readonly booths: readonly BoothRef[];
  /** `registration_values` given to `_cart_add`, spread into each registration. */
  readonly registrationValues?: Record<string, unknown> | null;
  /** Values the parent `_prepare_order_line_values` returned. */
  readonly baseValues?: Record<string, unknown>;
}

/**
 * `_prepare_order_line_values` (:32-61): with booths, every booth must belong
 * to the product being added, the line gets their event and one registration
 * command per booth carrying the registration values.
 *
 * Odoo raises UserError on a product mismatch; the port returns the message
 * as `ok: false` so the caller decides how to raise. `booths.event_id.id` is
 * a singleton access in Odoo; the port takes the first booth's event id and a
 * multi-booth line is recorded as a gap in the ledger.
 */
export function prepareBoothOrderLineValues(
  input: BoothOrderLineValuesInput,
): BoothLineValuesResult {
  const baseValues = input.baseValues ?? {};
  if (!input.booths.length) {
    return { ok: true, values: { ...baseValues } };
  }
  if (input.booths.some((booth) => booth.productId !== input.productId)) {
    return { ok: false, error: "The booth doesn't match with this product." };
  }
  return {
    ok: true,
    values: {
      ...baseValues,
      event_id: input.booths[0].eventId,
      event_booth_registration_ids: input.booths.map((booth) => ({
        operation: 'create' as const,
        values: { ...(input.registrationValues ?? {}), event_booth_id: booth.id },
      })),
    },
  };
}

export interface BoothOrderLineUpdateInput {
  /** `order_line.product_id` of the line being updated. */
  readonly productId: number;
  /** Booths browsed from `event_booth_pending_ids`; an empty list means none. */
  readonly booths: readonly BoothRef[];
  /** Ids of the registrations already on the order line, deleted first. */
  readonly existingRegistrationIds: readonly number[];
  /** `registration_values` given to the cart update, spread into each registration. */
  readonly registrationValues?: Record<string, unknown> | null;
  /** Values the parent `_prepare_order_line_update_values` returned. */
  readonly baseValues?: Record<string, unknown>;
}

/**
 * `_prepare_order_line_update_values` (:65-88): with booths, every booth must
 * belong to the line's product; the existing registrations are deleted and
 * one registration is created per booth. Odoo notes this branch probably
 * never runs (the FIXME above the method); the mismatch raises UserError and
 * the port returns the message as `ok: false`.
 */
export function prepareBoothOrderLineUpdateValues(
  input: BoothOrderLineUpdateInput,
): BoothLineValuesResult {
  const baseValues = input.baseValues ?? {};
  if (!input.booths.length) {
    return { ok: true, values: { ...baseValues } };
  }
  if (input.booths.some((booth) => booth.productId !== input.productId)) {
    return { ok: false, error: "The booth doesn't match with this product." };
  }
  const commands: BoothRegistrationCommand[] = [
    ...input.existingRegistrationIds.map((id) => ({ operation: 'delete' as const, id })),
    ...input.booths.map((booth) => ({
      operation: 'create' as const,
      values: { ...(input.registrationValues ?? {}), event_booth_id: booth.id },
    })),
  ];
  return {
    ok: true,
    values: { ...baseValues, event_booth_registration_ids: commands },
  };
}

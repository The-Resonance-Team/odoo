// Pure ports of website_event_booth_sale's sale.order extensions.
// Source: odoo-old/addons/website_event_booth_sale/models/sale_order.py
//   sale.order._cart_find_product_line        :16-30
//   sale.order._verify_updated_quantity       :32-37
//   sale.order._prepare_order_line_values     :39-72
//   sale.order._prepare_order_line_update_values :75-104
// The cart, ORM writes, product browse and action_confirm stay in the caller.

/** A cart line, reduced to the pending booth ids the cart lookup reads. */
export interface CartBoothLine {
  readonly eventBoothPendingIds: readonly number[];
}

/**
 * `_cart_find_product_line` (sale_order.py:16-30): the super lines are kept
 * when no booth ids are requested; otherwise only lines whose pending booths
 * overlap the requested ids (any booth in common), so one line owns one booth
 * set. The super product lookup is the caller's.
 */
export function filterCartProductLinesByBooth<T extends CartBoothLine>(
  lines: readonly T[],
  eventBoothPendingIds: readonly number[] | null | undefined,
): T[] {
  if (!eventBoothPendingIds || eventBoothPendingIds.length === 0) {
    return [...lines];
  }
  const requested = new Set(eventBoothPendingIds);
  return lines.filter((line) =>
    line.eventBoothPendingIds.some((boothId) => requested.has(boothId)),
  );
}

export const BOOTH_QUANTITY_CHANGE_WARNING =
  'You cannot manually change the quantity of an Event Booth product.';

export interface VerifyUpdatedQuantityInput {
  /** `product_id.service_tracking`. */
  readonly serviceTracking: string | null;
  /** `new_qty` requested by the cart update. */
  readonly newQuantity: number;
  /** The quantity returned by the super implementation. */
  readonly superQuantity: number;
  /** The warning returned by the super implementation. */
  readonly superWarning: string;
}

export interface VerifyUpdatedQuantityResult {
  readonly quantity: number;
  readonly warning: string;
}

/**
 * `_verify_updated_quantity` (sale_order.py:32-37): an event booth product
 * cannot be raised above 1 manually; the quantity is forced to 1 with a
 * warning. Every other case keeps the super decision.
 */
export function verifyUpdatedQuantity(
  input: VerifyUpdatedQuantityInput,
): VerifyUpdatedQuantityResult {
  if (input.serviceTracking === 'event_booth' && input.newQuantity > 1) {
    return { quantity: 1, warning: BOOTH_QUANTITY_CHANGE_WARNING };
  }
  return { quantity: input.superQuantity, warning: input.superWarning };
}

export const BOOTH_PRODUCT_MISMATCH = "The booth doesn't match with this product.";

/** One booth, reduced to the values the order line creation reads. */
export interface BoothForOrderLine {
  readonly id: number;
  readonly productId: number | null;
  readonly eventId: number | null;
}

/** The values written on one created event.booth.registration (Command.create). */
export interface BoothRegistrationCreateValues {
  readonly event_booth_id: number;
  readonly [key: string]: unknown;
}

export interface PrepareOrderLineValuesInput {
  /** The values built by the super implementation. */
  readonly values: Readonly<Record<string, unknown>>;
  readonly productId: number;
  readonly eventBoothPendingIds: readonly number[] | null | undefined;
  /** The booths, in the requested order. */
  readonly booths: readonly BoothForOrderLine[];
  /** The registration values posted by the booth form. */
  readonly registrationValues: Readonly<Record<string, unknown>> | null | undefined;
}

/**
 * `_prepare_order_line_values` (sale_order.py:39-72): without booth ids the
 * super values are kept. With booths, every booth must sell the added product
 * (else a UserError), and the line carries the event and one registration
 * create command per booth, seeded with the posted registration values.
 */
export function prepareOrderLineValues(
  input: PrepareOrderLineValuesInput,
): Record<string, unknown> {
  if (!input.eventBoothPendingIds || input.eventBoothPendingIds.length === 0) {
    return { ...input.values };
  }
  if (input.booths.some((booth) => booth.productId !== input.productId)) {
    throw new Error(BOOTH_PRODUCT_MISMATCH);
  }
  const registrationValues = input.registrationValues ?? {};
  return {
    ...input.values,
    event_id: input.booths[0]?.eventId ?? null,
    event_booth_registration_ids: input.booths.map(
      (booth): BoothRegistrationCreateValues => ({
        ...registrationValues,
        event_booth_id: booth.id,
      }),
    ),
  };
}

export interface ExistingBoothRegistration {
  readonly id: number;
}

export interface OrderLineForBoothUpdate {
  readonly productId: number | null;
  readonly eventBoothRegistrationIds: readonly ExistingBoothRegistration[];
}

export interface PrepareOrderLineUpdateValuesInput {
  /** The values built by the super implementation. */
  readonly values: Readonly<Record<string, unknown>>;
  readonly orderLine: OrderLineForBoothUpdate;
  readonly eventBoothPendingIds: readonly number[] | null | undefined;
  /** The booths, in the requested order. */
  readonly booths: readonly BoothForOrderLine[];
  /** The registration values posted by the booth form. */
  readonly registrationValues: Readonly<Record<string, unknown>> | null | undefined;
}

/**
 * A registration command: delete an existing registration or create one.
 * Mirrors Odoo's `Command.delete` / `Command.create` as data.
 */
export type BoothRegistrationCommand =
  | { readonly action: 'delete'; readonly id: number }
  | { readonly action: 'create'; readonly values: BoothRegistrationCreateValues };

export interface PrepareOrderLineUpdateValuesResult extends Record<string, unknown> {
  readonly event_booth_registration_ids?: readonly BoothRegistrationCommand[];
}

/**
 * `_prepare_order_line_update_values` (sale_order.py:75-104): without booth
 * ids the super values are kept. With booths, every booth must match the
 * line's product (else a UserError), existing registrations are deleted and
 * one registration is created per requested booth.
 */
export function prepareOrderLineUpdateValues(
  input: PrepareOrderLineUpdateValuesInput,
): PrepareOrderLineUpdateValuesResult {
  if (!input.eventBoothPendingIds || input.eventBoothPendingIds.length === 0) {
    return { ...input.values };
  }
  if (input.booths.some((booth) => booth.productId !== input.orderLine.productId)) {
    throw new Error(BOOTH_PRODUCT_MISMATCH);
  }
  const registrationValues = input.registrationValues ?? {};
  const commands: BoothRegistrationCommand[] = [
    ...input.orderLine.eventBoothRegistrationIds.map(
      (registration): BoothRegistrationCommand => ({ action: 'delete', id: registration.id }),
    ),
    ...input.booths.map(
      (booth): BoothRegistrationCommand => ({
        action: 'create',
        values: { ...registrationValues, event_booth_id: booth.id },
      }),
    ),
  ];
  return { ...input.values, event_booth_registration_ids: commands };
}

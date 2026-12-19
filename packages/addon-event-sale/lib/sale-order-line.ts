// Pure ports of event_sale's sale.order.line extensions.
// Source: odoo-old/addons/event_sale/models/sale_order_line.py (pinned
// 67611077d3ee):
//   _check_event_registration_ticket  :25-36
//   _compute_product_uom_readonly     :38-42
//   _init_registrations               :44-68
//   _compute_event_id                 :70-76
//   _compute_event_related            :78-87
//   _get_product_display_name         :105-111
//   _get_sale_order_line_multiline_description_sale :113-124
//   _get_display_price                :126-135
// and sale's _convert_to_sol_currency
// (odoo-old/addons/sale/models/sale_order_line.py:2224-2244). The
// dependency-only overrides (:89-103) add no behavior. Creates, searches and
// the tax/pricelist engines stay in the caller.

import { isCurrencyZero } from '@odoo/pkg-currency';

import type { RegistrationState } from '@odoo/addon-event';

export interface EventTicketCheckLine {
  readonly productName: string;
  readonly serviceTracking: string | null;
  readonly eventId: bigint | null;
  readonly eventTicketId: bigint | null;
  readonly eventSlotId: bigint | null;
  readonly isMultiSlots: boolean;
}

/**
 * `_check_event_registration_ticket` (:25-36): an event line needs an event,
 * a ticket and, for multi-slot events, a slot. Returns the ValidationError
 * message, or null; raising is the caller's.
 */
export function checkEventRegistrationTicket(line: EventTicketCheckLine): string | null {
  if (
    line.serviceTracking === 'event' &&
    (!line.eventId || !line.eventTicketId || (line.isMultiSlots && !line.eventSlotId))
  ) {
    return `The sale order line with the product ${line.productName} needs an event, a ticket and a slot in case the event has multiple time slots.`;
  }
  return null;
}

export interface EventIdLine {
  readonly id: bigint;
  readonly productId: bigint | null;
  readonly serviceTracking: string | null;
  readonly eventId: bigint | null;
  /** event_id.event_ticket_ids.product_id. */
  readonly ticketProductIds: readonly bigint[];
}

/**
 * `_compute_event_id` (:70-76): a line whose product is not tracked as an
 * event, or whose event does not sell that product as a ticket, loses its
 * event.
 */
export function computeEventId(lines: readonly EventIdLine[]): Map<bigint, bigint | null> {
  return new Map(
    lines.map((line) => {
      if (!line.productId || line.serviceTracking !== 'event') return [line.id, null];
      const eventId = line.ticketProductIds.includes(line.productId) ? line.eventId : null;
      return [line.id, eventId];
    }),
  );
}

export interface EventRelatedLine {
  readonly id: bigint;
  readonly eventId: bigint | null;
  readonly eventSlotId: bigint | null;
  /** event_slot_id.event_id. */
  readonly eventSlotEventId: bigint | null;
  readonly eventTicketId: bigint | null;
  /** event_ticket_id.event_id. */
  readonly eventTicketEventId: bigint | null;
}

export interface EventRelatedValues {
  readonly eventSlotId: bigint | null;
  readonly eventTicketId: bigint | null;
}

/**
 * `_compute_event_related` (:78-87): without an event both links clear; with
 * one, a slot or ticket from another event clears.
 */
export function computeEventRelated(
  lines: readonly EventRelatedLine[],
): Map<bigint, EventRelatedValues> {
  return new Map(
    lines.map((line) => {
      if (!line.eventId) return [line.id, { eventSlotId: null, eventTicketId: null }];
      return [
        line.id,
        {
          eventSlotId: line.eventSlotEventId === line.eventId ? line.eventSlotId : null,
          eventTicketId: line.eventTicketEventId === line.eventId ? line.eventTicketId : null,
        },
      ];
    }),
  );
}

export interface ProductUomReadonlyPlan {
  readonly readonlyIds: readonly bigint[];
  readonly delegatedIds: readonly bigint[];
}

/**
 * `_compute_product_uom_readonly` (:38-42): event lines force the UoM
 * readonly; every other line is delegated to sale's compute.
 */
export function planProductUomReadonly(
  lines: readonly { readonly id: bigint; readonly eventId: bigint | null }[],
): ProductUomReadonlyPlan {
  const readonlyIds: bigint[] = [];
  const delegatedIds: bigint[] = [];
  for (const line of lines) {
    if (line.eventId) readonlyIds.push(line.id);
    else delegatedIds.push(line.id);
  }
  return { readonlyIds, delegatedIds };
}

export interface RegistrationInitLine {
  readonly id: bigint;
  readonly orderId: bigint;
  readonly serviceTracking: string | null;
  readonly productUomQty: number;
  readonly priceTotal: number;
  /** line.currency_id.rounding. */
  readonly currencyRounding: number;
  /** registration_ids.state. */
  readonly registrationStates: readonly (RegistrationState | null)[];
}

export interface RegistrationCreateValues {
  readonly saleOrderLineId: bigint;
  readonly saleOrderId: bigint;
  readonly state?: 'draft';
}

/**
 * `_init_registrations` (:44-68): one registration per missing attendee of
 * each event line, counting the non-cancelled existing ones; the Python int
 * truncates the quantity. On a single order, a paid line keeps the new
 * registrations in draft until the attendee details are confirmed. The create
 * is the caller's.
 */
export function planInitRegistrations(
  lines: readonly RegistrationInitLine[],
  orderCount: number,
): RegistrationCreateValues[] {
  const values: RegistrationCreateValues[] = [];
  for (const line of lines) {
    if (line.serviceTracking !== 'event') continue;
    const existing = line.registrationStates.filter((state) => state !== 'cancel').length;
    const missing = Math.trunc(line.productUomQty) - existing;
    for (let index = 0; index < missing; index += 1) {
      const row: RegistrationCreateValues = { saleOrderLineId: line.id, saleOrderId: line.orderId };
      if (orderCount === 1 && !isCurrencyZero(line.priceTotal, line.currencyRounding)) {
        values.push({ ...row, state: 'draft' });
      } else {
        values.push(row);
      }
    }
  }
  return values;
}

export interface ProductDisplayNameValues {
  readonly eventTicketName: string | null;
  readonly productDisplayName: string;
}

/**
 * `_get_product_display_name` (:105-111): the ticket name when the line has a
 * ticket, else the product display name.
 */
export function computeProductDisplayName(values: ProductDisplayNameValues): string {
  return values.eventTicketName ?? values.productDisplayName;
}

export interface MultilineDescriptionSaleValues {
  readonly hasEventTicket: boolean;
  /** event_ticket_id._get_ticket_multiline_description(). */
  readonly ticketDescription: string;
  readonly eventSlotDisplayName: string | null;
  /** _get_sale_order_line_multiline_description_variants(). */
  readonly variantDescription: string;
  /** super()._get_sale_order_line_multiline_description_sale(). */
  readonly fallbackDescription: string;
}

/**
 * `_get_sale_order_line_multiline_description_sale` (:113-124): a ticket line
 * describes the ticket, then the slot, then the variants; other lines keep
 * sale's description.
 */
export function getSaleOrderLineMultilineDescriptionSale(
  values: MultilineDescriptionSaleValues,
): string {
  if (!values.hasEventTicket) return values.fallbackDescription;
  const slot = values.eventSlotDisplayName ? `\n${values.eventSlotDisplayName}` : '';
  return values.ticketDescription + slot + values.variantDescription;
}

export interface SolCurrencyConversion {
  readonly amount: number;
  readonly fromCurrencyId: bigint | null;
  /** line.currency_id or order_id.currency_id. */
  readonly toCurrencyId: bigint | null;
  readonly companyId: bigint | null;
  /** order_id.date_order. */
  readonly dateOrder: string | null;
  /** res.currency._convert(..., round=False). */
  readonly convert: (
    amount: number,
    fromCurrencyId: bigint,
    toCurrencyId: bigint,
    companyId: bigint | null,
    dateOrder: string | null,
  ) => number;
}

/**
 * `_convert_to_sol_currency` (sale_order_line.py:2224-2244): convert to the
 * line or order currency when both are set and differ, unrounded; otherwise
 * the amount is kept.
 */
export function convertToSolCurrency(input: SolCurrencyConversion): number {
  if (
    input.fromCurrencyId !== null &&
    input.toCurrencyId !== null &&
    input.fromCurrencyId !== input.toCurrencyId
  ) {
    return input.convert(
      input.amount,
      input.fromCurrencyId,
      input.toCurrencyId,
      input.companyId,
      input.dateOrder,
    );
  }
  return input.amount;
}

export interface DisplayPriceInput {
  readonly hasEventTicket: boolean;
  readonly hasEvent: boolean;
  /** pricelist_item_id._show_discount(). */
  readonly showDiscount: boolean;
  /** event_ticket.price_reduce in the pricelist context. */
  readonly ticketPriceReduce: number;
  readonly ticketPrice: number;
  /** event_ticket.company_id.currency_id or env.company.currency_id. */
  readonly companyCurrencyId: bigint;
  /** _convert_to_sol_currency for this line. */
  readonly convertToSolCurrency: (amount: number, currencyId: bigint) => number;
  /** super()._get_display_price(). */
  readonly fallbackPrice: number;
}

/**
 * `_get_display_price` (:126-135): a ticket line on an event shows the
 * ticket's reduced price, or its price when the pricelist shows a discount,
 * converted to the order currency; other lines keep sale's price.
 */
export function computeDisplayPrice(input: DisplayPriceInput): number {
  if (input.hasEventTicket && input.hasEvent) {
    const price = input.showDiscount ? input.ticketPrice : input.ticketPriceReduce;
    return input.convertToSolCurrency(price, input.companyCurrencyId);
  }
  return input.fallbackPrice;
}

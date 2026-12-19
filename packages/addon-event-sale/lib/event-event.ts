// Pure ports of event_sale's event.event extensions.
// Source: odoo-old/addons/event_sale/models/event_event.py (pinned
// 67611077d3ee):
//   _compute_sale_price_total  :21-46
//   action_view_linked_orders  :48-55
// The read_group search, the currency records and the writes stay in the
// caller; the domain, the grouping and the conversion are ported.

import type { Domain } from '@odoo/addon-event/registration';

/** The read_group domain of `_compute_sale_price_total` (:31-35). */
export function buildSalePriceTotalDomain(eventIds: readonly bigint[]): Domain {
  return [
    ['event_id', 'in', eventIds],
    ['price_total', '!=', 0],
    ['state', '=', 'sale'],
  ];
}

export interface SalePriceTotalEvent {
  readonly id: bigint;
  /** `event._origin.id`; a persisted event is its own origin. */
  readonly originId?: bigint | null;
  /** event.currency_id, the event company's currency. */
  readonly currencyId: bigint;
  readonly companyId: bigint | null;
}

/** One `_read_group` result row: event, line currency and summed price_total. */
export interface SalePriceSubtotalRow {
  readonly eventId: bigint;
  readonly currencyId: bigint;
  readonly sum: number;
}

/** `res.currency._convert` for the caller's currency records. */
export type CurrencyConverter = (
  amount: number,
  fromCurrencyId: bigint,
  toCurrencyId: bigint,
  companyId: bigint,
  date: Date,
) => number;

export interface SalePriceTotalInput {
  readonly events: readonly SalePriceTotalEvent[];
  /** The `_read_group` rows over these events, already filtered by the domain. */
  readonly subtotals: readonly SalePriceSubtotalRow[];
  /** `fields.Datetime.now()`, the conversion date. */
  readonly now: Date;
  /** `self.env.company` for events without a company. */
  readonly companyId: bigint;
  readonly convert: CurrencyConverter;
}

/**
 * `_compute_sale_price_total` (:21-46): per event, the confirmed sale order
 * line totals converted from each line currency to the event currency at
 * today's rate. The result is keyed by event id; Odoo accumulates on the
 * event origin and reads `event._origin` back.
 */
export function computeSalePriceTotal(input: SalePriceTotalInput): Map<bigint, number> {
  const eventsByOrigin = new Map<bigint, SalePriceTotalEvent>();
  const totals = new Map<bigint, number>();
  for (const event of input.events) {
    const originId = event.originId ?? event.id;
    eventsByOrigin.set(originId, event);
    totals.set(originId, 0);
  }
  for (const row of input.subtotals) {
    const event = eventsByOrigin.get(row.eventId);
    const total = totals.get(row.eventId);
    if (!event || total === undefined) {
      throw new Error(`sale price subtotal for unknown event ${row.eventId}`);
    }
    totals.set(
      row.eventId,
      total +
        input.convert(
          row.sum,
          row.currencyId,
          event.currencyId,
          event.companyId ?? input.companyId,
          input.now,
        ),
    );
  }
  return new Map(
    input.events.map((event) => [event.id, totals.get(event.originId ?? event.id) ?? 0]),
  );
}

/**
 * `action_view_linked_orders` (:48-55): the orders action scoped to the
 * confirmed orders that have a line on these events, without creating.
 */
export function buildLinkedOrdersAction(
  baseAction: Readonly<Record<string, unknown>>,
  eventIds: readonly bigint[],
): Record<string, unknown> {
  return {
    ...baseAction,
    domain: [
      ['state', '=', 'sale'],
      ['order_line.event_id', 'in', eventIds],
    ],
    context: { create: 0 },
  };
}

import { describe, expect, test } from 'bun:test';

import {
  buildLinkedOrdersAction,
  buildSalePriceTotalDomain,
  computeSalePriceTotal,
} from '../index';

import type { CurrencyConverter, SalePriceTotalEvent } from '../index';

// Odoo 20 source: odoo-old/addons/event_sale/models/event_event.py (pinned
// 67611077d3ee): _compute_sale_price_total :21-46, action_view_linked_orders
// :48-55.
// Odoo cases: odoo-old/addons/event_sale/tests/test_event_sale.py
//   test_event_sale_price_total, test_ticket_price_with_currency_conversion.

const now = new Date('2026-01-31T10:00:00Z');

const event = (
  id: bigint,
  currencyId: bigint,
  originId: bigint | null = null,
  companyId: bigint | null = null,
): SalePriceTotalEvent => ({ id, originId, currencyId, companyId });

describe('buildSalePriceTotalDomain (:31-35)', () => {
  test('confirmed, non-zero lines of these events', () => {
    expect(buildSalePriceTotalDomain([1n, 2n])).toEqual([
      ['event_id', 'in', [1n, 2n]],
      ['price_total', '!=', 0],
      ['state', '=', 'sale'],
    ]);
  });
});

describe('computeSalePriceTotal (:21-46)', () => {
  test('same currency sums the confirmed line totals', () => {
    // test_event_sale_price_total: expected = sum(sale_order_lines_ids.price_total).
    const result = computeSalePriceTotal({
      events: [event(1n, 10n)],
      subtotals: [
        { eventId: 1n, currencyId: 10n, sum: 190.5 },
        { eventId: 1n, currencyId: 10n, sum: 9.5 },
      ],
      now,
      companyId: 99n,
      convert: (amount) => amount,
    });
    expect(result.get(1n)).toBe(200);
  });

  test('each subtotal converts from its line currency to the event currency', () => {
    // test_ticket_price_with_currency_conversion: VEF order lines convert to
    // the event currency at the rate.
    const calls: unknown[][] = [];
    const convert: CurrencyConverter = (amount, from, to, company, date) => {
      calls.push([amount, from, to, company, date]);
      return from === to ? amount : amount * 5;
    };
    const result = computeSalePriceTotal({
      events: [event(1n, 2n, null, 3n)],
      subtotals: [
        { eventId: 1n, currencyId: 4n, sum: 1000 },
        { eventId: 1n, currencyId: 2n, sum: 10 },
      ],
      now,
      companyId: 99n,
      convert,
    });
    expect(result.get(1n)).toBe(5010);
    expect(calls).toEqual([
      [1000, 4n, 2n, 3n, now],
      [10, 2n, 2n, 3n, now],
    ]);
  });

  test('the environment company applies when the event has none', () => {
    const calls: unknown[][] = [];
    computeSalePriceTotal({
      events: [event(1n, 2n)],
      subtotals: [{ eventId: 1n, currencyId: 4n, sum: 1 }],
      now,
      companyId: 99n,
      convert: (...args) => {
        calls.push(args);
        return 0;
      },
    });
    expect(calls[0]?.[3]).toBe(99n);
  });

  test('subtotals accumulate on the event origin and read back per event', () => {
    // Odoo: dict.fromkeys(self._origin, 0) then .get(event._origin, 0).
    const result = computeSalePriceTotal({
      events: [event(10n, 2n, 7n)],
      subtotals: [{ eventId: 7n, currencyId: 2n, sum: 4 }],
      now,
      companyId: 99n,
      convert: (amount) => amount,
    });
    expect([...result]).toEqual([[10n, 4]]);
  });

  test('an event without subtotals is zero', () => {
    const result = computeSalePriceTotal({
      events: [event(1n, 2n), event(2n, 2n)],
      subtotals: [{ eventId: 2n, currencyId: 2n, sum: 3 }],
      now,
      companyId: 99n,
      convert: (amount) => amount,
    });
    expect([...result]).toEqual([
      [1n, 0],
      [2n, 3],
    ]);
  });

  test('a subtotal for an event outside the recordset is a programming error', () => {
    expect(() =>
      computeSalePriceTotal({
        events: [event(1n, 2n)],
        subtotals: [{ eventId: 5n, currencyId: 2n, sum: 1 }],
        now,
        companyId: 99n,
        convert: (amount) => amount,
      }),
    ).toThrow();
  });
});

describe('buildLinkedOrdersAction (:48-55)', () => {
  test('the confirmed orders of these events, without create', () => {
    expect(
      buildLinkedOrdersAction({ type: 'ir.actions.act_window', res_model: 'sale.order' }, [1n, 2n]),
    ).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'sale.order',
      domain: [
        ['state', '=', 'sale'],
        ['order_line.event_id', 'in', [1n, 2n]],
      ],
      context: { create: 0 },
    });
  });
});

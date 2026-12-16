// Odoo 20 source: odoo-old/addons/sale_stock/models/account_move.py.
// Odoo cases: test_sale_order_dates.py (invoice delivery date) and
// test_sale_stock.py (invoiced lot values, COGS moves).
import { describe, expect, test } from 'bun:test';

import {
  computeAccountMoveDeliveryDate,
  isSaleReinvoiceCandidate,
  protectedDeliveryDateTarget,
  selectSaleCogsMoveIds,
} from '../index';

describe('computeAccountMoveDeliveryDate (_compute_delivery_date, account_move.py:98-108)', () => {
  const identity = (date: Date) => date;

  test('a draft move takes the latest effective date of its sale orders', () => {
    // test_invoice_delivery_date (test_sale_order_dates.py:159-224).
    expect(
      computeAccountMoveDeliveryDate({
        state: 'draft',
        saleOrderEffectiveDates: [
          new Date('2026-01-01T00:00:00Z'),
          null,
          new Date('2026-01-03T00:00:00Z'),
        ],
        toUserTimezone: identity,
      }),
    ).toEqual(new Date('2026-01-03T00:00:00Z'));
  });

  test('the effective date is converted to the user timezone', () => {
    // test_so_invoice_delivery_date (test_sale_order_dates.py:225-262).
    const shifted = new Date('2026-01-03T05:30:00Z');
    expect(
      computeAccountMoveDeliveryDate({
        state: 'draft',
        saleOrderEffectiveDates: [new Date('2026-01-03T00:00:00Z')],
        toUserTimezone: () => shifted,
      }),
    ).toEqual(shifted);
  });

  test('a posted move and an empty date list give no delivery date', () => {
    // test_invoice_delivery_date_frozen_when_posted (test_sale_order_dates.py:263-290).
    expect(
      computeAccountMoveDeliveryDate({
        state: 'posted',
        saleOrderEffectiveDates: [new Date('2026-01-03T00:00:00Z')],
        toUserTimezone: identity,
      }),
    ).toBeNull();
    expect(
      computeAccountMoveDeliveryDate({
        state: 'draft',
        saleOrderEffectiveDates: [null],
        toUserTimezone: identity,
      }),
    ).toBeNull();
  });
});

describe('protectedDeliveryDateTarget (_get_protected_vals, account_move.py:110-119)', () => {
  test('the move protects its records and a line protects its move', () => {
    expect(protectedDeliveryDateTarget('account.move', 'account.move', 'account.move.line')).toBe(
      'records',
    );
    expect(
      protectedDeliveryDateTarget('account.move.line', 'account.move', 'account.move.line'),
    ).toBe('records-move-id');
  });

  test('other models are not protected', () => {
    expect(
      protectedDeliveryDateTarget('sale.order', 'account.move', 'account.move.line'),
    ).toBeNull();
  });
});

describe('selectSaleCogsMoveIds (_compute_cogs_move_ids, account_move.py:127-139)', () => {
  const move = {
    id: 1n,
    isValued: true,
    hasConsignedValuedLine: false,
    locationUsage: 'internal',
    locationDestUsage: 'customer',
  };

  test('a valued move touching the customer fills the field', () => {
    expect(selectSaleCogsMoveIds([move])).toEqual([1n]);
  });

  test('a consigned valued line or a transit location also counts', () => {
    expect(
      selectSaleCogsMoveIds([{ ...move, isValued: false, hasConsignedValuedLine: true }]),
    ).toEqual([1n]);
    expect(
      selectSaleCogsMoveIds([{ ...move, locationUsage: 'transit', locationDestUsage: 'internal' }]),
    ).toEqual([1n]);
  });

  test('an unvalued move or one away from customer and transit is skipped', () => {
    expect(selectSaleCogsMoveIds([{ ...move, isValued: false }])).toEqual([]);
    expect(selectSaleCogsMoveIds([{ ...move, locationDestUsage: 'internal' }])).toEqual([]);
  });
});

describe('isSaleReinvoiceCandidate (_sale_can_be_reinvoice, account_move.py:141-143)', () => {
  test('journal entries and COGS lines are not reinvoiced', () => {
    expect(isSaleReinvoiceCandidate({ moveType: 'entry', displayType: 'product' })).toBe(false);
    expect(isSaleReinvoiceCandidate({ moveType: 'out_invoice', displayType: 'cogs' })).toBe(false);
    expect(isSaleReinvoiceCandidate({ moveType: 'out_invoice', displayType: 'product' })).toBe(
      true,
    );
  });
});

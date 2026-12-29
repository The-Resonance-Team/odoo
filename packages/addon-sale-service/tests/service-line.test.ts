// Odoo 20 source: odoo-old/addons/sale_service/models/sale_order_line.py
// (pinned 67611077d3ee), _domain_sale_line_service and _compute_is_service.
import { describe, expect, test } from 'bun:test';

import { computeIsService, SALE_LINE_SERVICE_STATES, saleLineServiceDomain } from '../index';

describe('saleLineServiceDomain (_domain_sale_line_service, :16-30)', () => {
  test('the default domain keeps every leaf, in Odoo order', () => {
    expect(saleLineServiceDomain()).toEqual([
      ['is_service', '=', true],
      ['is_expense', '=', false],
      ['state', 'in', ['draft', 'sale', 'sent']],
    ]);
  });

  test('check_is_expense false drops only the expense leaf', () => {
    expect(saleLineServiceDomain({ checkIsExpense: false })).toEqual([
      ['is_service', '=', true],
      ['state', 'in', ['draft', 'sale', 'sent']],
    ]);
  });

  test('check_state false drops only the state leaf', () => {
    expect(saleLineServiceDomain({ checkState: false })).toEqual([
      ['is_service', '=', true],
      ['is_expense', '=', false],
    ]);
  });

  test('both flags false keep is_service, the only leaf that cannot be disabled', () => {
    expect(saleLineServiceDomain({ checkIsExpense: false, checkState: false })).toEqual([
      ['is_service', '=', true],
    ]);
  });

  test('an explicit true keeps the leaf, like kwargs.get(..., True)', () => {
    expect(saleLineServiceDomain({ checkIsExpense: true, checkState: true })).toEqual([
      ['is_service', '=', true],
      ['is_expense', '=', false],
      ['state', 'in', ['draft', 'sale', 'sent']],
    ]);
  });

  test('the accepted states are draft, sale and sent', () => {
    expect(SALE_LINE_SERVICE_STATES).toEqual(['draft', 'sale', 'sent']);
  });
});

describe('computeIsService (_compute_is_service, :32-37)', () => {
  test('a service product is a service', () => {
    expect(computeIsService('service')).toBe(true);
  });

  test('a consumable is not a service', () => {
    expect(computeIsService('consu')).toBe(false);
  });

  test('a combo product is not a service', () => {
    expect(computeIsService('combo')).toBe(false);
  });

  test('no product (null or undefined) is not a service', () => {
    expect(computeIsService(null)).toBe(false);
    expect(computeIsService(undefined)).toBe(false);
  });
});

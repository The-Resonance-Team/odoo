import { describe, expect, test } from 'bun:test';

import { isRepairOrder, REPAIR_ORDER_MODEL } from '../index';

describe('repair record guard', () => {
  test('the model name is Odoo repair.order', () => {
    expect(REPAIR_ORDER_MODEL).toBe('repair.order');
  });

  test('matches only a repair.order record', () => {
    expect(isRepairOrder({ _name: 'repair.order' })).toBe(true);
    expect(isRepairOrder({ _name: 'sale.order' })).toBe(false);
    expect(isRepairOrder({})).toBe(false);
    expect(isRepairOrder(null)).toBe(false);
    expect(isRepairOrder(undefined)).toBe(false);
  });
});

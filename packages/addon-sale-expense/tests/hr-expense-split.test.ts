import { describe, expect, test } from 'bun:test';

import { computeSplitSaleOrderId, getSplitWizardValues } from '@odoo/addon-sale-expense';

// Odoo 20 source: odoo-old/addons/sale_expense/models/hr_expense_split.py
// (pinned 67611077d3ee): _get_values :12-16, _compute_sale_order_id :23-26.

describe('computeSplitSaleOrderId (_compute_sale_order_id, :23-26)', () => {
  test('a reinvoicable split keeps its sale order', () => {
    expect(computeSplitSaleOrderId({ canBeReinvoiced: true, saleOrderId: 5n })).toBe(5n);
  });

  test('a non-reinvoicable split loses it', () => {
    expect(computeSplitSaleOrderId({ canBeReinvoiced: false, saleOrderId: 5n })).toBeNull();
  });
});

describe('getSplitWizardValues (_get_values, :12-16)', () => {
  test('the values carry the split sale order', () => {
    expect(getSplitWizardValues({ totalAmountCurrency: 10 }, 5n)).toEqual({
      totalAmountCurrency: 10,
      saleOrderId: 5n,
    });
  });

  test('an empty sale order is null', () => {
    expect(getSplitWizardValues({ totalAmountCurrency: 10 }, null).saleOrderId).toBeNull();
  });
});

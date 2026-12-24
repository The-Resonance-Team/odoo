import { describe, expect, test } from 'bun:test';

import { PRODUCT_LANDED_COST_USED_MESSAGE, planProductTemplateWrite } from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/product.py
// ProductTemplate.write at lines 21-28.

describe('planProductTemplateWrite (ProductTemplate.write, :21-28)', () => {
  test('disabling the flag on a product used in a journal item raises', () => {
    expect(
      planProductTemplateWrite({
        vals: { landed_cost_ok: false },
        productType: 'service',
        landedCostOk: true,
        usedInJournalItemCount: 1,
      }),
    ).toEqual({
      kind: 'error',
      message: PRODUCT_LANDED_COST_USED_MESSAGE,
      vals: { landed_cost_ok: false },
    });
  });

  test('changing the type away from service on a used product raises', () => {
    expect(
      planProductTemplateWrite({
        vals: { type: 'consu' },
        productType: 'service',
        landedCostOk: true,
        usedInJournalItemCount: 2,
      }).kind,
    ).toBe('error');
  });

  test('an unused product gets the flag forced false', () => {
    expect(
      planProductTemplateWrite({
        vals: { landed_cost_ok: false, name: 'Landed Cost' },
        productType: 'service',
        landedCostOk: true,
        usedInJournalItemCount: 0,
      }),
    ).toEqual({
      kind: 'write',
      vals: { landed_cost_ok: false, name: 'Landed Cost' },
    });
  });

  test('a type change to service does not trigger', () => {
    expect(
      planProductTemplateWrite({
        vals: { type: 'service' },
        productType: 'service',
        landedCostOk: true,
        usedInJournalItemCount: 1,
      }),
    ).toEqual({ kind: 'write', vals: { type: 'service' } });
  });

  test('a non-service product is untouched', () => {
    expect(
      planProductTemplateWrite({
        vals: { landed_cost_ok: false },
        productType: 'consu',
        landedCostOk: true,
        usedInJournalItemCount: 1,
      }),
    ).toEqual({ kind: 'write', vals: { landed_cost_ok: false } });
  });

  test('a product without the flag is untouched', () => {
    expect(
      planProductTemplateWrite({
        vals: { landed_cost_ok: false },
        productType: 'service',
        landedCostOk: false,
        usedInJournalItemCount: 1,
      }),
    ).toEqual({ kind: 'write', vals: { landed_cost_ok: false } });
  });

  test('unrelated writes pass through', () => {
    expect(
      planProductTemplateWrite({
        vals: { name: 'Landed Cost' },
        productType: 'service',
        landedCostOk: true,
        usedInJournalItemCount: 1,
      }),
    ).toEqual({ kind: 'write', vals: { name: 'Landed Cost' } });
  });
});

import { describe, expect, it } from 'bun:test';

import { BePosRestaurantError, beBarDemoTaxPlan } from '../index';
import type { BeBarDemoContext, BeBarProduct, BePosRefRecord } from '../index';

function refs(entries: Record<string, BePosRefRecord>): Map<string, BePosRefRecord> {
  return new Map(Object.entries(entries));
}

function context(overrides: Partial<BeBarDemoContext> = {}): BeBarDemoContext {
  return {
    companyId: 1,
    rootCompanyId: 1,
    chartTemplate: 'be_comp',
    refs: refs({
      'account.1_tax_alcohol_luxury': { id: 99, name: '21% Alcohol/Luxury' },
      'pos_restaurant.pos_category_cocktails': { id: 5, name: 'Cocktails' },
    }),
    ...overrides,
  };
}

const products: BeBarProduct[] = [
  { id: 1, posCategIds: [5] },
  { id: 2, posCategIds: [6, 5] },
  { id: 3, posCategIds: [] },
  { id: 4, posCategIds: [6] },
];

describe('beBarDemoTaxPlan', () => {
  it('replaces the taxes of every cocktail product by the alcohol tax', () => {
    expect(beBarDemoTaxPlan(context(), products)).toEqual({
      productIds: [1, 2],
      taxIds: [99],
    });
  });

  it('keeps the caller product order and includes multi-category products once', () => {
    const plan = beBarDemoTaxPlan(context(), [...products].reverse());
    expect(plan?.productIds).toEqual([2, 1]);
  });

  it('returns an empty product list when nothing matches', () => {
    expect(beBarDemoTaxPlan(context(), [{ id: 9, posCategIds: [6] }])).toEqual({
      productIds: [],
      taxIds: [99],
    });
  });

  it('does nothing on a non-Belgian chart', () => {
    expect(beBarDemoTaxPlan(context({ chartTemplate: 'vn' }), products)).toBeNull();
    expect(beBarDemoTaxPlan(context({ chartTemplate: null }), products)).toBeNull();
    expect(beBarDemoTaxPlan(context({ chartTemplate: '' }), products)).toBeNull();
  });

  it('does nothing when the cocktails category is missing', () => {
    const ctx = context();
    const withoutCategory: BeBarDemoContext = {
      ...ctx,
      refs: refs({ 'account.1_tax_alcohol_luxury': { id: 99, name: '21% Alcohol/Luxury' } }),
    };
    expect(beBarDemoTaxPlan(withoutCategory, products)).toBeNull();
  });

  it('raises when the alcohol tax is missing, like ChartTemplate.ref', () => {
    const ctx = context();
    const withoutTax: BeBarDemoContext = {
      ...ctx,
      refs: refs({ 'pos_restaurant.pos_category_cocktails': { id: 5, name: 'Cocktails' } }),
    };
    try {
      beBarDemoTaxPlan(withoutTax, products);
      throw new Error('expected a raise');
    } catch (error) {
      expect(error).toBeInstanceOf(BePosRestaurantError);
      expect((error as BePosRestaurantError).code).toBe('record_not_found');
    }
  });

  it('resolves the alcohol tax from the root company', () => {
    const ctx = context({
      companyId: 2,
      rootCompanyId: 1,
    });
    expect(beBarDemoTaxPlan(ctx, products)?.taxIds).toEqual([99]);
  });

  it('checks the chart and the tax before the cocktails category', () => {
    const ctx = context({ chartTemplate: 'be' });
    const empty: BeBarDemoContext = { ...ctx, refs: refs({}) };
    expect(() => beBarDemoTaxPlan(empty, products)).toThrow('tax_alcohol_luxury');
  });
});

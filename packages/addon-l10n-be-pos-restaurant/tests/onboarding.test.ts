import { describe, expect, it } from 'bun:test';

import { beRestaurantOnboardingPlan } from '../index';
import type { BePosRefRecord, BeRestaurantOnboardingContext } from '../index';

function refs(entries: Record<string, BePosRefRecord>): Map<string, BePosRefRecord> {
  return new Map(Object.entries(entries));
}

function scenarioRefs(): Record<string, BePosRefRecord> {
  return {
    'pos_restaurant.pos_config_main_restaurant': { id: 50, name: 'Restaurant' },
    'account.1_attn_VAT-OUT-21-L': { id: 21, name: '21%' },
    'account.1_attn_VAT-OUT-12-L': { id: 12, name: '12%' },
    'account.1_attn_VAT-OUT-06-L': { id: 6, name: '6%' },
  };
}

function context(
  overrides: Partial<BeRestaurantOnboardingContext> = {},
): BeRestaurantOnboardingContext {
  return {
    companyId: 1,
    rootCompanyId: 1,
    mainCompanyId: 1,
    chartTemplate: 'be_comp',
    refs: refs(scenarioRefs()),
    ...overrides,
  };
}

describe('beRestaurantOnboardingPlan', () => {
  it('runs the takeout plan for the resolved restaurant config', () => {
    const plan = beRestaurantOnboardingPlan(context());
    expect(plan.configRefName).toBe('pos_restaurant.pos_config_main_restaurant');
    expect(plan.configId).toBe(50);
    expect(plan.takeout?.fiscalPosition.existingId).toBeNull();
    expect(plan.takeout?.taxCopy?.originalTaxIds).toEqual([12, 21]);
  });

  it('suffixes the config ref for a non-main company and finds it there', () => {
    const entries = {
      ...scenarioRefs(),
      'pos_restaurant.pos_config_main_restaurant_2': { id: 52, name: 'Restaurant' },
    };
    const plan = beRestaurantOnboardingPlan(
      context({ companyId: 2, rootCompanyId: 1, refs: refs(entries) }),
    );
    expect(plan.configRefName).toBe('pos_restaurant.pos_config_main_restaurant_2');
    expect(plan.configId).toBe(52);
    expect(plan.takeout?.fiscalPosition.xmlid).toBe('account.2_pos_takeout_fp');
  });

  it('suffixes with the company id when the main company record is missing', () => {
    const plan = beRestaurantOnboardingPlan(context({ mainCompanyId: null }));
    expect(plan.configRefName).toBe('pos_restaurant.pos_config_main_restaurant_1');
  });

  it('does nothing more on a non-Belgian chart, without resolving the config', () => {
    const plan = beRestaurantOnboardingPlan(context({ chartTemplate: 'vn' }));
    expect(plan.configId).toBeNull();
    expect(plan.takeout).toBeNull();
  });

  it('does nothing when the config is missing', () => {
    const plan = beRestaurantOnboardingPlan(context({ refs: refs({}) }));
    expect(plan.configId).toBeNull();
    expect(plan.takeout).toBeNull();
  });

  it('still returns the ref name for a non-Belgian chart', () => {
    expect(beRestaurantOnboardingPlan(context({ chartTemplate: null })).configRefName).toBe(
      'pos_restaurant.pos_config_main_restaurant',
    );
  });
});

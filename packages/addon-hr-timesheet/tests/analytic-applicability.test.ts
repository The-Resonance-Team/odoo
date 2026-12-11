import { describe, expect, test } from 'bun:test';

import {
  getApplicability,
  getApplicabilityScore,
  getRelevantPlans,
  TIMESHEET_BUSINESS_DOMAIN,
} from '../index';

import type { AnalyticPlan, ApplicabilityRule } from '../index';

// Odoo 20 source: odoo-old/addons/analytic/models/analytic_plan.py
//   _get_score :486-495, _get_applicability :244-266,
//   get_relevant_plans :211-242;
// odoo-old/addons/hr_timesheet/models/analytic_applicability.py:10-15 (the
// timesheet business domain).
// Odoo cases: analytic/tests/test_analytic_account.py:44-81
// (test_get_plans_without_options, test_get_plans_with_option),
// analytic/tests/test_plan_operations.py:113-150 (test_validate_company_plans)
// and hr_timesheet/tests/test_timesheet.py:811-825
// (test_mandatory_plan_timesheet_applicability).

function rule(overrides: Partial<ApplicabilityRule> = {}): ApplicabilityRule {
  return {
    businessDomain: TIMESHEET_BUSINESS_DOMAIN,
    applicability: 'mandatory',
    companyId: null,
    ...overrides,
  };
}

function plan(overrides: Partial<AnalyticPlan> = {}): AnalyticPlan {
  return {
    id: 1n,
    sequence: 10,
    allAccountCount: 1,
    parentId: null,
    defaultApplicability: 'optional',
    applicabilityRules: [],
    ...overrides,
  };
}

describe('getApplicabilityScore (_get_score, analytic_plan.py:486-495)', () => {
  test('without a business domain only a company match scores 0.5', () => {
    expect(getApplicabilityScore(rule(), {})).toBe(0);
    expect(getApplicabilityScore(rule({ companyId: 1n }), { companyId: 1n })).toBe(0.5);
    // No company on the rule and no company in the context is not a match.
    expect(getApplicabilityScore(rule(), { companyId: 1n })).toBe(0);
  });

  test('a business domain match is worth 1 and a mismatch -1', () => {
    expect(getApplicabilityScore(rule(), { businessDomain: 'timesheet' })).toBe(1);
    expect(
      getApplicabilityScore(rule({ companyId: 1n }), {
        businessDomain: 'timesheet',
        companyId: 1n,
      }),
    ).toBe(1.5);
    expect(
      getApplicabilityScore(rule({ companyId: 1n }), {
        businessDomain: 'general',
        companyId: 1n,
      }),
    ).toBe(-1);
    expect(getApplicabilityScore(rule(), { businessDomain: 'general' })).toBe(-1);
  });
});

describe('getApplicability (_get_applicability, analytic_plan.py:244-266)', () => {
  test('without rules the plan default is kept', () => {
    expect(getApplicability('optional', [], {})).toBe('optional');
    expect(getApplicability('mandatory', [], { businessDomain: 'timesheet' })).toBe('mandatory');
  });

  test('a timesheet mandatory rule makes the plan mandatory', () => {
    // Odoo case: test_mandatory_plan_timesheet_applicability (test_timesheet.py:811-825).
    const rules = [rule({ applicability: 'mandatory' })];
    expect(getApplicability('optional', rules, { businessDomain: 'timesheet' })).toBe('mandatory');
  });

  test('a rule of another business domain does not apply', () => {
    // test_get_plans_with_option: a general rule leaves the timesheet domain alone.
    const rules = [rule({ businessDomain: 'general', applicability: 'unavailable' })];
    expect(getApplicability('mandatory', rules, { businessDomain: 'timesheet' })).toBe('mandatory');
  });

  test('a company-scoped rule is ignored by another company', () => {
    // test_validate_company_plans: the mandatory rule only exists in company 2.
    const rules = [rule({ applicability: 'mandatory', companyId: 2n })];
    expect(
      getApplicability('optional', rules, { businessDomain: 'timesheet', companyId: 1n }),
    ).toBe('optional');
    expect(
      getApplicability('optional', rules, { businessDomain: 'timesheet', companyId: 2n }),
    ).toBe('mandatory');
  });

  test('a company-scoped rule applies when the context has no company', () => {
    // The filter keeps the rule when kwargs has no company_id, and the
    // business-domain match scores 1.
    const rules = [rule({ applicability: 'unavailable', companyId: 2n })];
    expect(getApplicability('optional', rules, { businessDomain: 'timesheet' })).toBe(
      'unavailable',
    );
  });

  test('a company-only rule does not beat the 0.5 baseline', () => {
    const rules = [
      rule({ businessDomain: 'general', applicability: 'unavailable', companyId: 1n }),
    ];
    expect(getApplicability('optional', rules, { companyId: 1n })).toBe('optional');
  });

  test('the best score wins when several rules match', () => {
    // The company match scores 1.5 and beats the domain-only rule at 1.
    const rules = [
      rule({ applicability: 'unavailable', companyId: 1n }),
      rule({ applicability: 'mandatory' }),
    ];
    expect(
      getApplicability('optional', rules, { businessDomain: 'timesheet', companyId: 1n }),
    ).toBe('unavailable');
  });

  test('an applicability in the context forces the answer', () => {
    // test_get_plans_with_option: kwargs {'applicability': 'optional'} keeps
    // every plan visible, even an unavailable rule.
    const rules = [rule({ applicability: 'unavailable' })];
    expect(
      getApplicability('mandatory', rules, {
        businessDomain: 'timesheet',
        applicability: 'optional',
      }),
    ).toBe('optional');
  });
});

describe('getRelevantPlans (get_relevant_plans, analytic_plan.py:211-242)', () => {
  test('keeps root plans with accounts that are not unavailable', () => {
    const plans = [
      plan({ id: 1n, sequence: 20, allAccountCount: 3 }),
      plan({ id: 2n, sequence: 10, allAccountCount: 0 }),
      plan({ id: 3n, sequence: 30, allAccountCount: 5, parentId: 1n }),
      plan({ id: 4n, sequence: 40, allAccountCount: 2, defaultApplicability: 'unavailable' }),
    ];
    expect(getRelevantPlans(plans, [], { businessDomain: 'timesheet' })).toEqual([
      { planId: 1n, applicability: 'optional' },
    ]);
  });

  test('a mandatory timesheet rule is reported per plan', () => {
    const plans = [plan({ id: 1n, applicabilityRules: [rule({ applicability: 'mandatory' })] })];
    expect(getRelevantPlans(plans, [], { businessDomain: 'timesheet' })).toEqual([
      { planId: 1n, applicability: 'mandatory' },
    ]);
  });

  test('an existing account plan is forced optional when unavailable', () => {
    const plans = [
      plan({ id: 1n, sequence: 20 }),
      plan({ id: 4n, sequence: 40, defaultApplicability: 'unavailable' }),
    ];
    expect(getRelevantPlans(plans, [4n], { businessDomain: 'timesheet' })).toEqual([
      { planId: 1n, applicability: 'optional' },
      { planId: 4n, applicability: 'optional' },
    ]);
  });

  test('an existing account whose root plan is gone is dropped', () => {
    const plans = [plan({ id: 1n, sequence: 20 })];
    expect(getRelevantPlans(plans, [99n], {})).toEqual([{ planId: 1n, applicability: 'optional' }]);
  });

  test('an existing account plan already available is not duplicated', () => {
    const plans = [plan({ id: 1n, sequence: 20 })];
    expect(getRelevantPlans(plans, [1n, 1n], {})).toEqual([
      { planId: 1n, applicability: 'optional' },
    ]);
  });

  test('forced plans sort with the root plans by sequence', () => {
    const plans = [
      plan({ id: 1n, sequence: 30 }),
      plan({ id: 2n, sequence: 10, defaultApplicability: 'unavailable' }),
    ];
    expect(getRelevantPlans(plans, [2n], {})).toEqual([
      { planId: 2n, applicability: 'optional' },
      { planId: 1n, applicability: 'optional' },
    ]);
  });

  test('an unknown existing root plan is dropped like browse().exists()', () => {
    expect(getRelevantPlans([plan()], [9n], {})).toEqual([
      { planId: 1n, applicability: 'optional' },
    ]);
  });
});

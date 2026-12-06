import { describe, expect, it } from 'bun:test';

import {
  AnalyticDistributionError,
  accountColumnName,
  normalizeDistribution,
  parseDistributionAccountIds,
  planColumnName,
} from '../distribution';
import type { AnalyticAccountRef, AnalyticDistributionErrorCode } from '../distribution';

// Synthetic identities: the source never sees a specific id, only a positive
// account id and the plan it belongs to. PLAN_A is the project root plan.
const PLAN_A = 10n;
const PLAN_B = 20n;
const A: AnalyticAccountRef = { id: 1n, planId: PLAN_A };
const B: AnalyticAccountRef = { id: 2n, planId: PLAN_B };
const C: AnalyticAccountRef = { id: 3n, planId: PLAN_A };
const ACCOUNTS = [A, B, C];

function expectCode(run: () => unknown, code: AnalyticDistributionErrorCode): void {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(AnalyticDistributionError);
    expect((error as AnalyticDistributionError).code).toBe(code);
    return;
  }
  throw new Error(`expected a typed error with code ${code}`);
}

describe('normalizeDistribution', () => {
  // Odoo source cases are cited per test; these are unit vectors over the
  // pure function, not a differential run against the Odoo ORM.

  it('accepts a single account at 100% (test_analytic_account.py:25,29)', () => {
    expect(normalizeDistribution({ '1': 100 }, ACCOUNTS)).toEqual({ '1': 100 });
  });

  it('accepts the "account,plan" key case: a key holds account ids, the plan is implied (test_plan_operations.py:102)', () => {
    // Odoo's test uses `f"{test_account.id},{mandatory_account.id}"`, two
    // accounts from two plans; the second component is another account, not a
    // plan id (analytic_line.py:68-69 joins account ids only).
    expect(normalizeDistribution({ '1,2': 100 }, ACCOUNTS)).toEqual({ '1,2': 100 });
  });

  it('accepts several accounts summing to 100 and orders keys by id (analytic_mixin.py:230-243)', () => {
    expect(normalizeDistribution({ '2': 40, '1': 60 }, ACCOUNTS)).toEqual({ '1': 60, '2': 40 });
  });

  it('rejects a sum above 100', () => {
    expectCode(() => normalizeDistribution({ '1': 60, '2': 50 }, ACCOUNTS), 'sum-not-100');
  });

  it('rejects a sum below 100', () => {
    expectCode(() => normalizeDistribution({ '1': 60, '2': 30 }, ACCOUNTS), 'sum-not-100');
  });

  it('checks each required root plan separately (analytic_mixin.py:230-243)', () => {
    // A mandatory plan missing from the distribution totals 0 and fails.
    expectCode(
      () =>
        normalizeDistribution({ '1': 100 }, ACCOUNTS, { requiredRootPlanIds: [PLAN_A, PLAN_B] }),
      'sum-not-100',
    );
    // One key spanning both plans gives each plan the full percentage,
    // exactly as _validate_distribution counts it per account.
    expect(
      normalizeDistribution({ '1,2': 100 }, ACCOUNTS, { requiredRootPlanIds: [PLAN_A, PLAN_B] }),
    ).toEqual({ '1,2': 100 });
    // No mandatory plan: Odoo returns before validating (same for []).
    expect(normalizeDistribution({ '1': 40 }, ACCOUNTS, { requiredRootPlanIds: [] })).toEqual({
      '1': 40,
    });
  });

  it('groups required plans by root plan (analytic_plan.py:118-119)', () => {
    const subAccount: AnalyticAccountRef = { id: 4n, planId: 21n, rootPlanId: PLAN_B };
    expect(
      normalizeDistribution({ '4': 100 }, [subAccount], { requiredRootPlanIds: [PLAN_B] }),
    ).toEqual({ '4': 100 });
  });

  it('rejects malformed keys (analytic_mixin.py:126-133)', () => {
    for (const key of ['', 'abc', '1,,2', '1,', ',1', '1,a', '__update__']) {
      expectCode(() => normalizeDistribution({ [key]: 100 }, ACCOUNTS), 'bad-key');
    }
    // A repeated account is structurally malformed even though Python's
    // isdigit() constraint would accept it.
    expectCode(() => normalizeDistribution({ '1,1': 100 }, ACCOUNTS), 'bad-key');
  });

  it('rejects two accounts of one plan in one key', () => {
    // A key's accounts fill plan columns one each (analytic_line.py:248-262);
    // two accounts of one plan would silently drop one while double counting
    // the percentage in _validate_distribution.
    expectCode(() => normalizeDistribution({ '1,3': 100 }, ACCOUNTS), 'cross-plan-account');
  });

  it('rejects a catalog that puts one account in two plans (analytic_account.py:38-43)', () => {
    expectCode(
      () => normalizeDistribution({ '1': 100 }, [A, { id: 1n, planId: PLAN_B }]),
      'cross-plan-account',
    );
  });

  it('rejects unknown accounts', () => {
    expectCode(() => normalizeDistribution({ '9': 100 }, ACCOUNTS), 'unknown-account');
  });

  it('rejects non-numeric percentages', () => {
    expectCode(
      () => normalizeDistribution({ '1': '100' as unknown as number }, ACCOUNTS),
      'non-numeric-percentage',
    );
    expectCode(
      () => normalizeDistribution({ '1': Number.NaN }, ACCOUNTS),
      'non-numeric-percentage',
    );
  });

  it('rounds at Percentage Analytic precision (analytic_mixin.py:246-253; analytic_data.xml:5-6)', () => {
    expect(normalizeDistribution({ '1': 33.333, '2': 66.667 }, ACCOUNTS)).toEqual({
      '1': 33.33,
      '2': 66.67,
    });
  });

  it('merges keys naming the same combination (analytic_mixin.py:205-215)', () => {
    expect(normalizeDistribution({ '1,2': 60, '2,1': 40 }, ACCOUNTS)).toEqual({ '1,2': 100 });
  });

  it('keeps a zero percentage (the format constraint checks keys only)', () => {
    expect(normalizeDistribution({ '1': 100, '2': 0 }, ACCOUNTS)).toEqual({ '1': 100, '2': 0 });
  });

  it('accepts a negative percentage when the total is 100; downstream meaning is unverified', () => {
    expect(normalizeDistribution({ '1': 120, '2': -20 }, ACCOUNTS)).toEqual({
      '1': 120,
      '2': -20,
    });
  });

  it('treats null as an empty distribution (analytic_mixin.py:61,131)', () => {
    expect(normalizeDistribution(null, ACCOUNTS)).toEqual({});
  });

  it('rejects a non-object distribution', () => {
    expectCode(() => normalizeDistribution([], ACCOUNTS), 'bad-key');
    expectCode(() => normalizeDistribution('1:100', ACCOUNTS), 'bad-key');
  });
});

describe('parseDistributionAccountIds', () => {
  it('collects ids from every key (analytic_mixin.py:50-57)', () => {
    expect([...parseDistributionAccountIds({ '1,2': 50, '3': 50 })].sort()).toEqual([1n, 2n, 3n]);
  });

  it('accepts a list of distributions with null entries', () => {
    expect([...parseDistributionAccountIds([{ '1': 100 }, null, { '2,3': 50 }])]).toEqual([
      1n,
      2n,
      3n,
    ]);
  });

  it('returns an empty set for null and empty input', () => {
    expect(parseDistributionAccountIds(null).size).toBe(0);
    expect(parseDistributionAccountIds(undefined).size).toBe(0);
    expect(parseDistributionAccountIds({}).size).toBe(0);
  });

  it('rejects a malformed key instead of raising ValueError', () => {
    expectCode(() => parseDistributionAccountIds({ abc: 100 }), 'bad-key');
  });
});

describe('plan columns', () => {
  it('uses account_id for the project root plan and x_plan<id>_id otherwise (analytic_plan.py:113-116)', () => {
    expect(planColumnName(PLAN_A, PLAN_A)).toBe('account_id');
    expect(planColumnName(PLAN_B, PLAN_A)).toBe('x_plan20_id');
  });

  it('uses the account root plan for its column (analytic_plan.py:118-119)', () => {
    expect(accountColumnName(A, PLAN_A)).toBe('account_id');
    expect(accountColumnName({ id: 4n, planId: 21n, rootPlanId: PLAN_B }, PLAN_A)).toBe(
      'x_plan20_id',
    );
    // Without a resolved root, plan_id is the root.
    expect(accountColumnName({ id: 5n, planId: PLAN_B }, PLAN_A)).toBe('x_plan20_id');
  });
});

// Pure ports of project_sale_expense/models/hr_expense.py.
// Source: odoo-old commit 67611077d3ee. The analytic distribution format is
// {"<account id>[,<account id>]": percentage}; browse, prefetch, with_context,
// analytic account creation and the super() calls stay with the caller.

export type AnalyticDistribution = Readonly<Record<string, number>>;

export interface ExpenseAnalyticDistributionInput {
  /** analytic_distribution computed by super() for the expense (null for False). */
  readonly expenseDistribution: AnalyticDistribution | null;
  /** sale_order_id.project_id._get_analytic_distribution() (null for False). */
  readonly projectDistribution: AnalyticDistribution | null;
  /**
   * root_plan_id of each analytic account id in either distribution
   * (null for an account with no root plan / False).
   * Mirrors the prefetched account.analytic.account records.
   */
  readonly accountRootPlans: ReadonlyMap<bigint, bigint | null>;
}

export interface ExpenseMoveDistributionInput {
  /** Whether the expense has sale_order_id.project_id. */
  readonly hasSaleOrderProject: boolean;
  /** Whether project.account_id is set. */
  readonly projectHasAnalyticAccount: boolean;
  /** expense.analytic_distribution (null or {} is falsy in Odoo). */
  readonly expenseDistribution: AnalyticDistribution | null;
  /** project._get_analytic_distribution(). */
  readonly projectDistribution: AnalyticDistribution | null;
}

export type ExpenseMoveDistributionPlan =
  | { readonly action: 'unchanged' }
  | {
      readonly action: 'set-distribution';
      /** True when project._create_analytic_account() must run before the write. */
      readonly createProjectAnalyticAccount: boolean;
      readonly distribution: AnalyticDistribution | null;
    };

/** _get_analytic_account_ids_from_distributions (analytic_mixin.py:50-58). */
function getAccountIds(distribution: AnalyticDistribution | null): bigint[] {
  if (!distribution) {
    return [];
  }
  const ids = new Set<bigint>();
  for (const key of Object.keys(distribution)) {
    for (const part of key.split(',')) {
      ids.add(BigInt(part));
    }
  }
  return [...ids];
}

function nonNullRootPlans(
  ids: readonly bigint[],
  accountRootPlans: ReadonlyMap<bigint, bigint | null>,
): Set<bigint> {
  const plans = new Set<bigint>();
  for (const id of ids) {
    const plan = accountRootPlans.get(id);
    if (plan !== undefined && plan !== null) {
      plans.add(plan);
    }
  }
  return plans;
}

function copyDistribution(
  distribution: AnalyticDistribution | null,
): Record<string, number> | null {
  return distribution ? { ...distribution } : null;
}

/**
 * _compute_analytic_distribution (hr_expense.py:9-41), for a record with
 * sale_order_id and when 'project_id' is not in the context. When no project
 * account shares a root plan with the expense accounts, both distributions
 * are kept (project keys win on collision); otherwise the project
 * distribution takes precedence over the expense's.
 */
export function computeExpenseAnalyticDistribution(
  input: ExpenseAnalyticDistributionInput,
): Record<string, number> {
  const { expenseDistribution, projectDistribution, accountRootPlans } = input;
  const expenseRootPlans = nonNullRootPlans(getAccountIds(expenseDistribution), accountRootPlans);
  const projectRootPlans = nonNullRootPlans(getAccountIds(projectDistribution), accountRootPlans);
  const samePlan = [...projectRootPlans].some((plan) => expenseRootPlans.has(plan));
  if (samePlan) {
    return copyDistribution(projectDistribution) ?? copyDistribution(expenseDistribution) ?? {};
  }
  return {
    ...(expenseDistribution ?? {}),
    ...(projectDistribution ?? {}),
  };
}

/**
 * _create_move (hr_expense.py:43-55), as a per-expense plan: without a sale
 * order project or with an analytic distribution already set, nothing is
 * written; otherwise the project's distribution is used, creating the
 * project's analytic account first when it has none.
 */
export function planExpenseMoveDistribution(
  input: ExpenseMoveDistributionInput,
): ExpenseMoveDistributionPlan {
  if (
    !input.hasSaleOrderProject ||
    (input.expenseDistribution !== null && Object.keys(input.expenseDistribution).length > 0)
  ) {
    return { action: 'unchanged' };
  }
  return {
    action: 'set-distribution',
    createProjectAnalyticAccount: !input.projectHasAnalyticAccount,
    distribution: copyDistribution(input.projectDistribution),
  };
}

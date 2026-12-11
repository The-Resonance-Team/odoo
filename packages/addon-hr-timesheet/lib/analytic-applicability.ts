// Pure ports of Odoo 20 analytic applicability decisions.
// Source: odoo-old/addons/analytic/models/analytic_plan.py (pinned
// 67611077d3ee) and the hr_timesheet extension in
// odoo-old/addons/hr_timesheet/models/analytic_applicability.py.
//   account.analytic.applicability fields  :445-477
//   _get_score                             :486-495
//   _get_applicability                     :244-266
//   get_relevant_plans                     :211-242
// The ORM cache of get_relevant_plans, record browsing and the presentation
// fields (name, color, column name) stay in the caller.

/** `applicability` selection of account.analytic.applicability (:460-470). */
export type Applicability = 'optional' | 'mandatory' | 'unavailable';

/**
 * hr_timesheet adds the timesheet business domain to the selection
 * (analytic_applicability.py:10-15). The ORM cascade delete of plans when the
 * domain is removed is not ported.
 */
export const TIMESHEET_BUSINESS_DOMAIN = 'timesheet';

/** One account.analytic.applicability row, its company resolved to an id. */
export interface ApplicabilityRule {
  readonly businessDomain: string;
  readonly applicability: Applicability;
  /** `company_id`; null for Odoo's empty many2one. */
  readonly companyId: bigint | null;
}

/** The kwargs of _get_score/_get_applicability that decide applicability. */
export interface ApplicabilityContext {
  /** `business_domain`, e.g. TIMESHEET_BUSINESS_DOMAIN. */
  readonly businessDomain?: string | null;
  /** `company_id`. */
  readonly companyId?: bigint | null;
  /** `applicability` forces the answer, e.g. for distribution models (:248-250). */
  readonly applicability?: Applicability;
}

/**
 * `_get_score` (analytic_plan.py:486-495): a company match is worth 0.5 and a
 * business-domain match 1; a mismatched business domain returns -1 even when
 * the company matches. Without a business domain only the company weight is
 * returned.
 */
export function getApplicabilityScore(
  rule: ApplicabilityRule,
  context: ApplicabilityContext,
): number {
  const score = rule.companyId && context.companyId ? 0.5 : 0;
  if (!context.businessDomain) {
    return score;
  }
  return context.businessDomain === rule.businessDomain ? score + 1 : -1;
}

/**
 * `_get_applicability` (analytic_plan.py:244-266): the best-scoring rule must
 * beat the 0.5 baseline strictly, else the plan keeps its default
 * applicability. Rules of another company are ignored, and `applicability` in
 * the context short-circuits everything.
 */
export function getApplicability(
  defaultApplicability: Applicability,
  rules: readonly ApplicabilityRule[],
  context: ApplicabilityContext,
): Applicability {
  if (context.applicability !== undefined) {
    return context.applicability;
  }
  let score = 0.5;
  let applicability = defaultApplicability;
  for (const rule of rules) {
    if (
      rule.companyId !== null &&
      context.companyId != null &&
      rule.companyId !== context.companyId
    ) {
      continue;
    }
    const ruleScore = getApplicabilityScore(rule, context);
    if (ruleScore > score) {
      applicability = rule.applicability;
      score = ruleScore;
    }
  }
  return applicability;
}

/** A root analytic plan with the values that decide its applicability. */
export interface AnalyticPlan {
  readonly id: bigint;
  /** `sequence`, the display order (:79). */
  readonly sequence: number;
  /** `all_account_count` over the plan's accounts (:66-69). */
  readonly allAccountCount: number;
  /** `parent_id`; null for a root plan. */
  readonly parentId: bigint | null;
  /** `default_applicability`, company dependent, 'optional' by ir.default (:75-83,91-99). */
  readonly defaultApplicability: Applicability;
  /** `applicability_ids` (:85-90). */
  readonly applicabilityRules: readonly ApplicabilityRule[];
}

/** One entry of get_relevant_plans (:232-242). */
export interface RelevantPlan {
  readonly planId: bigint;
  readonly applicability: Applicability;
}

/**
 * `get_relevant_plans` (analytic_plan.py:211-242): the root plans that have
 * accounts and are not unavailable, plus the root plans of already-selected
 * accounts (forced plans, always optional), ordered by sequence. The caller
 * resolves account ids to root plan ids and supplies every root plan; the ORM
 * cache and presentation fields stay outside.
 */
export function getRelevantPlans(
  plans: readonly AnalyticPlan[],
  existingAccountRootPlanIds: readonly bigint[],
  context: ApplicabilityContext,
): RelevantPlan[] {
  const rootPlans = plans.filter(
    (plan) =>
      plan.allAccountCount > 0 &&
      plan.parentId === null &&
      getApplicability(plan.defaultApplicability, plan.applicabilityRules, context) !==
        'unavailable',
  );
  const rootPlanIds = new Set(rootPlans.map((plan) => plan.id));
  const forcedIds = [...new Set(existingAccountRootPlanIds)].filter((id) => !rootPlanIds.has(id));
  const plansById = new Map(plans.map((plan) => [plan.id, plan]));
  const entries: { plan: AnalyticPlan; forced: boolean }[] = rootPlans.map((plan) => ({
    plan,
    forced: false,
  }));
  for (const id of forcedIds) {
    // `browse(ids).exists()` (analytic_plan.py:229) silently drops an id
    // that no longer exists, so a missing plan is skipped, not an error.
    const plan = plansById.get(id);
    if (plan) {
      entries.push({ plan, forced: true });
    }
  }
  entries.sort((left, right) => left.plan.sequence - right.plan.sequence);
  return entries.map(({ plan, forced }) => ({
    planId: plan.id,
    applicability: forced
      ? 'optional'
      : getApplicability(plan.defaultApplicability, plan.applicabilityRules, context),
  }));
}

import type { AnalyticAccountRef, AnalyticDistribution } from '@odoo/addon-analytic';

/** Read one analytic distribution model by id. */
export interface AnalyticDistributionReadInput {
  readonly id: bigint;
  /**
   * Company record-rule scope for the model and for the analytic accounts
   * used to normalize it: exact company or shared (company_id NULL). The
   * Odoo rule also matches parent companies, which is not modelled.
   */
  readonly companyId?: bigint;
  /**
   * Root plans whose totals must equal 100. Omitted or empty skips the sum
   * check: Odoo validates only mandatory plans and a stored distribution
   * model may be partial, so a read must not reject it by default. Pass root
   * plan ids to enforce Odoo's mandatory-plan check.
   */
  readonly requiredRootPlanIds?: readonly bigint[];
}

/** Read a page of analytic distribution models, ordered by id. */
export interface AnalyticDistributionListInput {
  readonly companyId?: bigint;
  readonly requiredRootPlanIds?: readonly bigint[];
  readonly limit?: number;
  readonly offset?: number;
}

export interface AnalyticDistributionReadResult {
  readonly id: bigint;
  readonly companyId: bigint | null;
  readonly partnerId: bigint | null;
  readonly partnerCategoryId: bigint | null;
  readonly sequence: number | null;
  /** Canonical form: sorted ids, merged combinations, rounded percentages. */
  readonly distribution: AnalyticDistribution;
  /** Account ids named by the stored keys, before catalog resolution. */
  readonly accountIds: readonly bigint[];
  /** The visible account catalog used for normalization, ordered by id. */
  readonly accounts: readonly AnalyticAccountRef[];
}

export interface AnalyticDistributionPage {
  readonly items: readonly AnalyticDistributionReadResult[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}

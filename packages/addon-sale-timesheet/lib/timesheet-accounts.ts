// Pure ports of the sale_timesheet analytic account handling on timesheets.
// Source: odoo-old/addons/sale_timesheet/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   _timesheet_convert_sol_uom :262-265
//   _timesheet_preprocess_get_accounts :271-300
//   _timesheet_postprocess :302-308
// The browse, exists, mandatory plan lookup and writes are the caller's.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

import { pythonRound, pythonStringList } from './numeric';

/**
 * `next(iter(distribution)).split(',')` mapped to integers: the analytic
 * account ids of the first distribution key.
 */
export function parseDistributionAccountIds(distribution: string | null): bigint[] {
  if (distribution === null || distribution === '') return [];
  return distribution
    .split(',')
    .map((accountId) => BigInt(accountId.trim()))
    .filter((accountId) => accountId !== 0n);
}

/**
 * `_timesheet_convert_sol_uom` (:262-265): the sale line quantity converted to
 * the target unit at the Product Unit precision and Python-rounded to 2.
 */
export function convertSolUom(values: {
  readonly productUomQty: number;
  readonly productUom: UnitOfMeasure | null;
  readonly toUom: UnitOfMeasure;
  readonly digits: number;
}): number {
  const converted = computeQuantity(values.productUom, values.productUomQty, values.toUom, {
    digits: values.digits,
    roundingMethod: 'HALF-UP',
  });
  return pythonRound(converted, 2);
}

export interface AnalyticAccountRef {
  readonly id: bigint;
  /** `account.root_plan_id._column_name()` (e.g. `account_id`, `plan2_id`). */
  readonly planColumnName: string;
}

export interface MandatoryPlanRef {
  readonly columnName: string;
  readonly name: string;
}

export interface TimesheetAccountsInput {
  /** The first key of the sale line analytic distribution; null without one. */
  readonly distribution: string | null;
  readonly soLineName: string;
  /** The distribution accounts resolved with `exists()`, in distribution order. */
  readonly accounts: readonly AnalyticAccountRef[];
  readonly projectAccountId: bigint | null;
  /** `_get_mandatory_plans(company, business_domain='timesheet')`. */
  readonly mandatoryPlans: readonly MandatoryPlanRef[];
  /** `self._get_plan_fnames()`: every analytic column of the model. */
  readonly planFnames: readonly string[];
}

export type TimesheetAccountsResult =
  | { readonly kind: 'fallback' }
  | {
      readonly kind: 'missing-plans';
      readonly missingPlanNames: readonly string[];
      readonly message: string;
    }
  | {
      readonly kind: 'accounts';
      readonly accountIdPerFname: Readonly<Record<string, bigint | null>>;
    };

/**
 * `_timesheet_preprocess_get_accounts` (:271-300): when the sale line carries
 * an analytic distribution with more than the project's main account, the
 * timesheet takes one account per analytic plan from it. Otherwise the base
 * preprocessing applies (`fallback`). A mandatory timesheet plan missing from
 * the distribution raises Odoo's ValidationError, returned here as a decision.
 */
export function planTimesheetAccounts(input: TimesheetAccountsInput): TimesheetAccountsResult {
  if (input.distribution === null || input.accounts.length === 0) {
    return { kind: 'fallback' };
  }
  const hasOneProjectMainAccount =
    input.accounts.length === 1 && input.accounts[0].id === input.projectAccountId;
  if (hasOneProjectMainAccount) {
    return { kind: 'fallback' };
  }
  const planColumnNames = new Set(input.accounts.map((account) => account.planColumnName));
  const mandatoryPlans = input.mandatoryPlans.filter((plan) => plan.columnName !== 'account_id');
  const missingPlanNames = mandatoryPlans
    .filter((plan) => !planColumnNames.has(plan.columnName))
    .map((plan) => plan.name);
  if (missingPlanNames.length > 0) {
    return {
      kind: 'missing-plans',
      missingPlanNames,
      message: `'${pythonStringList(missingPlanNames)}' analytic plan(s) required on the analytic distribution of the sale order item '${input.soLineName}' linked to the timesheet.`,
    };
  }
  const accountIdPerFname: Record<string, bigint | null> = {};
  for (const planFname of input.planFnames) {
    accountIdPerFname[planFname] = null;
  }
  for (const account of input.accounts) {
    accountIdPerFname[account.planColumnName] = account.id;
  }
  return { kind: 'accounts', accountIdPerFname };
}

/**
 * `_timesheet_postprocess` (:302-308): when a sale line was written and the
 * timesheet has no analytic account, it falls back on the project account.
 */
export function computeTimesheetAccountId(values: {
  readonly soLineWritten: boolean;
  readonly timesheetAccountId: bigint | null;
  readonly projectAccountId: bigint | null;
}): bigint | null {
  if (values.soLineWritten && values.timesheetAccountId === null) {
    return values.projectAccountId;
  }
  return values.timesheetAccountId;
}

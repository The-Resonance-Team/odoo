// Pure ports of the Odoo 20 project_hr_expense hr.expense analytic
// distribution overrides.
// Source: odoo-old/addons/project_hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _compute_analytic_distribution :7-14
//   create                         :16-24
// The recordset loop, the ORM writes and super().create stay in the caller:
// these helpers take plain values and return the values to assign.

import type { AnalyticDistribution } from '@odoo/addon-analytic';
import { computeAnalyticDistribution } from '@odoo/addon-hr-expense';

/** Odoo's `analytic_distribution` value; Odoo's False is null. */
export type Distribution = AnalyticDistribution | null;

export interface ProjectDistributionValues {
  /** `env.context.get('project_id')`; null when the context has no project. */
  readonly projectId: bigint | null;
  /**
   * `project.project.browse(project_id)._get_analytic_distribution()`,
   * resolved by the caller (analytic/models/analytic_line.py:71-73).
   */
  readonly projectDistribution: Distribution;
  /** The expense's current `analytic_distribution`. */
  readonly currentDistribution: Distribution;
  /**
   * `account.analytic.distribution.model._get_distribution(...)`, the input
   * of the super compute (hr_expense/models/hr_expense.py:932-942).
   */
  readonly modelDistribution: Distribution;
}

export interface ProjectDistributionResult {
  /** True when the project branch ran instead of the super compute. */
  readonly fromProject: boolean;
  /** The value assigned to `expense.analytic_distribution`. */
  readonly distribution: Distribution;
}

/**
 * `_compute_analytic_distribution` (hr_expense.py:7-14): with a `project_id`
 * in the context the project's analytic distribution is used instead of the
 * distribution model: each expense keeps its own distribution when it is
 * non-empty and takes the project's otherwise (:12-14). Without a project id
 * the hr_expense super compute runs (:8-10): the model distribution when
 * non-empty, else the current distribution.
 */
export function computeProjectAnalyticDistribution(
  values: ProjectDistributionValues,
): ProjectDistributionResult {
  if (!values.projectId) {
    return {
      fromProject: false,
      distribution: computeAnalyticDistribution({
        distribution: values.modelDistribution,
        currentDistribution: values.currentDistribution,
      }),
    };
  }
  return {
    fromProject: true,
    distribution: orDistribution(values.currentDistribution, values.projectDistribution),
  };
}

/** Python `a or b`: a null or empty distribution is falsy. */
function orDistribution(a: Distribution, b: Distribution): Distribution {
  return a !== null && Object.keys(a).length > 0 ? a : b;
}

export interface ProjectCreateValues {
  /** `env.context.get('project_id')`; null when the context has no project. */
  readonly projectId: bigint | null;
  /** `project.project.browse(project_id)._get_analytic_distribution()`. */
  readonly projectDistribution: Distribution;
  /** The `create` `vals_list`. */
  readonly valsList: readonly Readonly<Record<string, unknown>>[];
}

/**
 * `create` (hr_expense.py:16-24): with a `project_id` in the context and a
 * non-empty project distribution, every vals without an
 * `analytic_distribution` key gets the project's (:19-23). An existing key is
 * kept even when its value is false, like `vals.get(key, default)`. Odoo
 * mutates the vals in place; the port returns new objects.
 */
export function applyProjectDistributionOnCreate(
  values: ProjectCreateValues,
): Readonly<Record<string, unknown>>[] {
  const valsList = values.valsList.map((vals) => ({ ...vals }));
  if (!values.projectId) return valsList;
  const distribution = values.projectDistribution;
  if (distribution === null || Object.keys(distribution).length === 0) return valsList;
  return valsList.map((vals) =>
    'analytic_distribution' in vals ? vals : { ...vals, analytic_distribution: distribution },
  );
}

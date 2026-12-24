// Pure port of the Odoo 20 project_hr_expense hr.expense company-paid move
// context override.
// Source: odoo-old/addons/project_hr_expense/models/hr_expense.py (pinned
// 67611077d3ee)
//   _get_company_paid_move_creation_context :26-27

import { getCompanyPaidMoveCreationContext } from '@odoo/addon-hr-expense';

/**
 * `_get_company_paid_move_creation_context` (:26-27): the hr_expense hook
 * plus `project_id: False`, so a company-paid expense move is not created in
 * the project context. The base hook's keys are kept and `project_id` wins.
 * The default argument is the ported hr_expense hook, which adds no key.
 */
export function getProjectCompanyPaidMoveCreationContext(
  baseContext: Readonly<Record<string, unknown>> = getCompanyPaidMoveCreationContext(),
): Readonly<Record<string, unknown>> {
  return { ...baseContext, project_id: false };
}

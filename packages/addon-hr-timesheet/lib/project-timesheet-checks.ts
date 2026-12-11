// Pure ports of the hr_timesheet checks and value selections on project.project.
// Source: odoo-old/addons/hr_timesheet/models/project_project.py (pinned
// 67611077d3ee). ORM searches and writes stay in the caller.
//   _check_allow_timesheet               :139-147
//   _get_processed_analytic_account_vals :252-266
//   _toggle_template_mode condition      :278-281

export interface AllowTimesheetValues {
  readonly allowTimesheets: boolean;
  readonly accountId: bigint | null;
  readonly isTemplate: boolean;
  /** The project plan name used in the message (`_get_all_plans`). */
  readonly projectPlanName: string;
}

/**
 * `_check_allow_timesheet` (:139-147): a non-template project with timesheets
 * needs an analytic account. Odoo raises ValidationError naming the project
 * plan; the port returns the message.
 */
export function checkAllowTimesheet(values: AllowTimesheetValues): string | null {
  if (values.allowTimesheets && !values.accountId && !values.isTemplate) {
    return `To use the timesheets feature, you need an analytic account for your project. Please set one up in the plan '${values.projectPlanName}' or turn off the timesheets feature.`;
  }
  return null;
}

export interface AnalyticAccountProjectVals {
  readonly allow_timesheets?: boolean | null;
  readonly account_id?: bigint | null;
  readonly is_template?: boolean | null;
}

export interface AnalyticAccountValsDefaults {
  readonly allow_timesheets?: boolean | null;
  readonly account_id?: bigint | null;
  readonly is_template?: boolean | null;
}

/**
 * `_get_processed_analytic_account_vals` (:252-266): the create values that
 * need an analytic account, i.e. timesheets enabled and neither an account nor
 * a template. A value present in the dict wins over the default, even when it
 * is falsy, like Python's dict.get. The selected dicts are returned as given so
 * the caller can write the created account into them.
 */
export function selectAnalyticAccountVals<T extends AnalyticAccountProjectVals>(
  valsList: readonly T[],
  defaults: AnalyticAccountValsDefaults,
): T[] {
  const picked = (vals: T, key: keyof AnalyticAccountValsDefaults) =>
    Object.prototype.hasOwnProperty.call(vals, key) ? vals[key] : defaults[key];
  return valsList.filter(
    (vals) =>
      Boolean(picked(vals, 'allow_timesheets')) &&
      !picked(vals, 'account_id') &&
      !picked(vals, 'is_template'),
  );
}

export interface TemplateToggleValues {
  readonly isTemplate: boolean;
  readonly allowTimesheets: boolean;
  readonly accountId: bigint | null;
}

/**
 * `_toggle_template_mode` (:278-281): converting a template back to a regular
 * project with timesheets but no analytic account creates one first.
 */
export function needsAnalyticAccountOnTemplateToggle(values: TemplateToggleValues): boolean {
  return !values.isTemplate && values.allowTimesheets && !values.accountId;
}

// Pure port of crm_mail_plugin's lead formatting.
// Source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   _format_lead :120-156
// formatLang, the translation `_()` and image_data_uri stay in the caller: the
// money inputs are already formatted (a plain string is the default) and only
// the English msgid text is rendered.

export interface LeadRevenuesInput {
  /** formatLang(env, expected_revenue, currency_obj=company_currency) (:126-130). */
  readonly expectedRevenue: string;
  readonly probability: number;
  /** request.env.user.has_group('crm.group_use_recurring_revenues') (:133). */
  readonly useRecurringRevenues: boolean;
  /** `recurring_revenue`; Odoo treats 0 as falsy (:134). */
  readonly recurringRevenue: number | null;
  /** `recurring_plan.name`; the recordset is falsy when unset (:135). */
  readonly recurringPlanName: string | null;
  /** formatLang(env, recurring_revenue, currency_obj=company_currency); defaults to the plain number. */
  readonly recurringRevenueFormatted?: string;
  /** Python str(probability); defaults to a Python-like float string. */
  readonly probabilityText?: string;
}

/**
 * Python `str(float)` for the probability placeholder: integral values keep
 * the `.0` suffix. Exponent notation can differ in edge cases (Python
 * `1e-07` against JavaScript `1e-7`), so the caller may pass the text.
 */
function pythonFloatStr(value: number): string {
  if (Number.isNaN(value)) {
    return 'nan';
  }
  if (value === Infinity) {
    return 'inf';
  }
  if (value === -Infinity) {
    return '-inf';
  }
  if (Object.is(value, -0)) {
    return '-0.0';
  }
  const text = String(value);
  return Number.isInteger(value) && !text.includes('e') ? `${text}.0` : text;
}

/** The branch condition of :132-136: the group, a truthy revenue and a plan. */
export function computeUsesRecurringRevenue(input: LeadRevenuesInput): boolean {
  return (
    input.useRecurringRevenues &&
    Boolean(input.recurringRevenue) &&
    Boolean(input.recurringPlanName)
  );
}

/**
 * The `revenues_description` of `_format_lead` (:142-154): the recurring
 * msgid when the branch holds, the simple one otherwise. Translations are not
 * ported; the English msgid is rendered.
 */
export function computeRevenuesDescription(input: LeadRevenuesInput): string {
  const probability = input.probabilityText ?? pythonFloatStr(input.probability);
  if (computeUsesRecurringRevenue(input)) {
    const recurring = input.recurringRevenueFormatted ?? String(input.recurringRevenue);
    return `${input.expectedRevenue} + ${recurring} ${input.recurringPlanName} at ${probability}%`;
  }
  return `${input.expectedRevenue} at ${probability}%`;
}

export interface LeadFormatInput extends LeadRevenuesInput {
  readonly id: bigint;
  readonly name: string;
}

export interface LeadFormatValues {
  readonly id: bigint;
  readonly name: string;
  readonly revenues_description: string;
}

/** `_format_lead` (:120-156): the id, the name and the revenues description. */
export function formatLead(input: LeadFormatInput): LeadFormatValues {
  return {
    id: input.id,
    name: input.name,
    revenues_description: computeRevenuesDescription(input),
  };
}

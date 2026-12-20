// Carryover target override of the monthly VAT report in l10n_it.

/** Odoo xmlid l10n_it.tax_monthly_report_line_vp9_applied_carryover, shortened. */
export const IT_VP9_APPLIED_CARRYOVER_XMLID = 'tax_monthly_report_line_vp9_applied_carryover';

export interface ItCarryoverTargetInput {
  /** report_line_id.code of the expression's report line. */
  readonly lineCode: string | null;
  /** options['date']['date_to'], an ISO date string. */
  readonly dateTo: string;
  /** The expression's configured carryover_target, e.g. 'VP8._applied_carryover_credit'. */
  readonly carryoverTarget: string | null;
}

/**
 * account.report.expression._get_carryover_target_expression
 * (addons/l10n_it/models/account_report.py:10-19): on line VP14, in December,
 * a target starting with VP8 is redirected to the VP9 applied-carryover
 * expression. Returns the redirect target xmlid, or null when l10n_it does not
 * override (the caller then uses the base implementation, which is not
 * ported). An invalid date throws like fields.Date.from_string does.
 */
export function itCarryoverTargetExpression(input: ItCarryoverTargetInput): string | null {
  if (input.lineCode !== 'VP14') return null;
  if (monthOfIsoDate(input.dateTo) !== 12) return null;
  if (input.carryoverTarget === null || !input.carryoverTarget.startsWith('VP8')) return null;
  return IT_VP9_APPLIED_CARRYOVER_XMLID;
}

function monthOfIsoDate(value: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) throw new Error(`invalid date: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    month < 1 ||
    month > 12 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`invalid date: ${value}`);
  }
  return month;
}

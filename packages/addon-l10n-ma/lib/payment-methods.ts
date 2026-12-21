/**
 * Payment-method-line outstanding account assignment of l10n_ma
 * models/account_journal.py:7-13 and models/template_ma.py:75-85.
 *
 * account_journal overrides both payment-method-line computes and always
 * calls `_assign_outstanding_account_to_payment_method_lines(direction,
 * chart_template='ma')`. template_ma repeats the assignment for the company's
 * bank journals after the chart is loaded, but only when the loaded template
 * is 'ma'. The ORM compute and the account data it looks up are not ported:
 * this module records the decisions only (which direction, which chart
 * template, when).
 */

export const MA_CHART_TEMPLATE = 'ma';

export type MaPaymentDirection = 'inbound' | 'outbound';

/** Both compute overrides exist, inbound first in the source. */
export const MA_PAYMENT_METHOD_DIRECTIONS: readonly MaPaymentDirection[] = ['inbound', 'outbound'];

export interface MaOutstandingAccountAssignment {
  readonly direction: MaPaymentDirection;
  readonly chartTemplate: typeof MA_CHART_TEMPLATE;
}

/** The chart template is fixed to 'ma' for either direction (account_journal.py:9, :13). */
export function maOutstandingAccountAssignment(
  direction: MaPaymentDirection,
): MaOutstandingAccountAssignment {
  return { direction, chartTemplate: MA_CHART_TEMPLATE };
}

/**
 * The post-load reassignments for a loaded template (template_ma.py:75-85):
 * both directions for 'ma', none for any other template.
 */
export function maPostLoadAssignments(
  templateCode: string,
): readonly MaOutstandingAccountAssignment[] {
  if (templateCode !== MA_CHART_TEMPLATE) return [];
  return MA_PAYMENT_METHOD_DIRECTIONS.map(maOutstandingAccountAssignment);
}

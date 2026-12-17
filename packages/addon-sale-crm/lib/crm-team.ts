// _compute_dashboard_button_name and action_primary_channel_button
// (odoo-old/addons/sale_crm/models/crm_team.py:9-18), the sale_crm overrides of
// crm.team's computes.

import { computeDashboardButtonName } from '@odoo/addon-crm';

import type { DashboardButtonValues } from '@odoo/addon-crm';

export interface SaleTeamDashboardButtonValues extends DashboardButtonValues {
  /** context in_sales_app. */
  readonly inSalesApp: boolean;
}

/**
 * _compute_dashboard_button_name (sale_crm :9-13): in the Sales app, a team
 * using opportunities shows "Sales Analysis" instead of the crm result
 * (addon-crm's computeDashboardButtonName, crm/models/crm_team.py:778-781).
 * Teams without opportunities keep that result.
 */
export function computeSaleTeamDashboardButtonName(values: SaleTeamDashboardButtonValues): string {
  const baseName = computeDashboardButtonName(values);
  return values.inSalesApp && values.useOpportunities ? 'Sales Analysis' : baseName;
}

export interface SaleTeamPrimaryChannelInput {
  /** context in_sales_app. */
  readonly inSalesApp: boolean;
  readonly useOpportunities: boolean;
}

export const SALE_TEAM_SALES_ANALYSIS_ACTION = 'sale.action_order_report_so_salesteam';

/**
 * action_primary_channel_button (sale_crm :15-18): in the Sales app, a team
 * using opportunities opens the sale analysis; otherwise the crm action is
 * used (null here means the caller keeps the super result).
 */
export function selectSaleTeamPrimaryChannelAction(
  input: SaleTeamPrimaryChannelInput,
): string | null {
  return input.inSalesApp && input.useOpportunities ? SALE_TEAM_SALES_ANALYSIS_ACTION : null;
}

// Public entry point: pure ports of Odoo 20 sale_crm behavior (crm.lead's
// sale data and quotation bridge, crm.team's sales-app button, sale.order's
// confirmation context). Implementation lives in lib/ and is private
// (packages/README.md). Views, data, reports, controllers, wizards and
// ORM/DML are not ported; docs/diff/sale-crm.md maps every method.

export type {
  LeadSaleData,
  LeadSaleDataInput,
  LeadSaleOrder,
  OrderMergeCommand,
  OpportunityQuotationContext,
  OpportunityQuotationContextInput,
  RevenueUpdateInput,
  SaleOrderState,
  UtmReference,
} from './lib/crm-lead';
export {
  computeLeadSaleData,
  computeMergeOrderCommands,
  computeOpportunityQuotationContext,
  computeQuotationAction,
  computeRevenueUpdate,
  CRM_QUOTATION_PARTNER_ACTION,
  isActionViewSaleQuotationState,
  isLeadQuotationState,
  isLeadSaleOrderState,
  SALE_ACTION_QUOTATIONS_NEW,
  selectSingleActionResId,
} from './lib/crm-lead';

export type { SaleTeamDashboardButtonValues, SaleTeamPrimaryChannelInput } from './lib/crm-team';
export {
  computeSaleTeamDashboardButtonName,
  SALE_TEAM_SALES_ANALYSIS_ACTION,
  selectSaleTeamPrimaryChannelAction,
} from './lib/crm-team';

export { getSaleOrderConfirmContext } from './lib/sale-order';

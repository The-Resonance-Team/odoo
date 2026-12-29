// gamification.goal.definition records of gamification_sale_crm
// (odoo-old/addons/gamification_sale_crm/data/gamification_sale_crm_data.xml:5-147).
// The records are storage-backed; this port keeps their values and the domain
// decision they encode, not the XML import. Values are the effective ones:
// condition defaults to 'higher' and batch fields are set on every record.

import type { Domain } from './domain';

/** gamification.goal.definition.computation_mode values used by this addon. */
export type GoalComputationMode = 'count' | 'sum';

/** gamification.goal.definition.condition: whether a higher or lower value is better. */
export type GoalCondition = 'higher' | 'lower';

/** The ir.model references of the addon's goal definitions (xmlids). */
export type GoalModel =
  | 'account.model_account_invoice_report'
  | 'crm.model_crm_lead'
  | 'sale.model_sale_order';

export interface GoalDefinition {
  /** The data record's xmlid, gamification_sale_crm.<id>. */
  readonly xmlid: string;
  readonly name: string;
  readonly description: string;
  readonly computationMode: GoalComputationMode;
  /** Effective value, after the 'higher' model default. */
  readonly condition: GoalCondition;
  /** The target and current values are in the company currency. */
  readonly monetary: boolean;
  /** The unit of the target and current values; null when the record has none. */
  readonly suffix: string | null;
  readonly model: GoalModel;
  /** The ir.model.fields reference summed by a 'sum' goal; null when absent. */
  readonly field: string | null;
  /** The ir.model.fields reference giving the date of the evaluated period. */
  readonly fieldDate: string;
  /** The filter domain; its field names are Odoo field names. */
  readonly domain: Domain;
  readonly batchMode: boolean;
  /** The ir.model.fields reference that distinguishes users in batch mode. */
  readonly batchDistinctiveField: string;
  /** The expression compared with the distinctive field; 'user.id' at the pin. */
  readonly batchUserExpression: string;
}

const INVOICE_REPORT: GoalModel = 'account.model_account_invoice_report';
const CRM_LEAD: GoalModel = 'crm.model_crm_lead';
const INVOICE_DATE = 'account.field_account_invoice_report__invoice_date';
const INVOICE_USER = 'account.field_account_invoice_report__invoice_user_id';
const CRM_USER = 'crm.field_crm_lead__user_id';
const USER_ID = 'user.id';

const OUT_INVOICE_DOMAIN: Domain = [
  ['state', '!=', 'cancel'],
  ['move_type', '=', 'out_invoice'],
];
const PAID_OUT_INVOICE_DOMAIN: Domain = [
  ['payment_state', 'in', ['paid', 'in_payment']],
  ['move_type', '=', 'out_invoice'],
];
const OUT_REFUND_DOMAIN: Domain = [
  ['state', '!=', 'cancel'],
  ['move_type', '=', 'out_refund'],
];
const LEAD_OR_OPPORTUNITY_DOMAIN: Domain = [
  '|',
  ['type', '=', 'lead'],
  ['type', '=', 'opportunity'],
];
const LEAD_DOMAIN: Domain = [['type', '=', 'lead']];
const OPPORTUNITY_DOMAIN: Domain = [['type', '=', 'opportunity']];
const CONFIRMED_ORDER_DOMAIN: Domain = [['state', 'not in', ['draft', 'sent', 'cancel']]];

export const CRM_GOAL_DEFINITIONS: readonly GoalDefinition[] = [
  {
    // :5-18
    xmlid: 'gamification_sale_crm.definition_crm_tot_invoices',
    name: 'Total Invoiced',
    description: '',
    computationMode: 'sum',
    condition: 'higher',
    monetary: true,
    suffix: null,
    model: INVOICE_REPORT,
    field: 'account.field_account_invoice_report__price_subtotal',
    fieldDate: INVOICE_DATE,
    domain: OUT_INVOICE_DOMAIN,
    batchMode: true,
    batchDistinctiveField: INVOICE_USER,
    batchUserExpression: USER_ID,
  },
  {
    // :19-32
    xmlid: 'gamification_sale_crm.definition_crm_nbr_new_leads',
    name: 'New Leads',
    description: 'Based on the creation date',
    computationMode: 'count',
    condition: 'higher',
    monetary: false,
    suffix: 'leads',
    model: CRM_LEAD,
    field: null,
    fieldDate: 'crm.field_crm_lead__create_date',
    domain: LEAD_OR_OPPORTUNITY_DOMAIN,
    batchMode: true,
    batchDistinctiveField: CRM_USER,
    batchUserExpression: USER_ID,
  },
  {
    // :33-47
    xmlid: 'gamification_sale_crm.definition_crm_lead_delay_open',
    name: 'Time to Qualify a Lead',
    description: 'The average number of days to open the case (lower than)',
    computationMode: 'sum',
    condition: 'lower',
    monetary: false,
    suffix: 'days',
    model: CRM_LEAD,
    field: 'crm.field_crm_lead__day_close',
    fieldDate: 'crm.field_crm_lead__date_closed',
    domain: LEAD_DOMAIN,
    batchMode: true,
    batchDistinctiveField: CRM_USER,
    batchUserExpression: USER_ID,
  },
  {
    // :48-63
    xmlid: 'gamification_sale_crm.definition_crm_lead_delay_close',
    name: 'Days to Close a Deal',
    description: 'The average number of days to close the case (lower than)',
    computationMode: 'sum',
    condition: 'lower',
    monetary: false,
    suffix: 'days',
    model: CRM_LEAD,
    field: 'crm.field_crm_lead__day_open',
    fieldDate: 'crm.field_crm_lead__date_open',
    domain: [],
    batchMode: true,
    batchDistinctiveField: CRM_USER,
    batchUserExpression: USER_ID,
  },
  {
    // :64-76
    xmlid: 'gamification_sale_crm.definition_crm_nbr_new_opportunities',
    name: 'New Opportunities',
    description: 'Based on the opening date',
    computationMode: 'count',
    condition: 'higher',
    monetary: false,
    suffix: 'opportunities',
    model: CRM_LEAD,
    field: null,
    fieldDate: 'crm.field_crm_lead__date_open',
    domain: OPPORTUNITY_DOMAIN,
    batchMode: true,
    batchDistinctiveField: CRM_USER,
    batchUserExpression: USER_ID,
  },
  {
    // :77-89
    xmlid: 'gamification_sale_crm.definition_crm_nbr_sale_order_created',
    name: 'New Sales Orders',
    description: 'Based on the creation date',
    computationMode: 'count',
    condition: 'higher',
    monetary: false,
    suffix: 'orders',
    model: 'sale.model_sale_order',
    field: null,
    fieldDate: 'sale.field_sale_order__date_order',
    domain: CONFIRMED_ORDER_DOMAIN,
    batchMode: true,
    batchDistinctiveField: 'sale.field_sale_order__user_id',
    batchUserExpression: USER_ID,
  },
  {
    // :90-101
    xmlid: 'gamification_sale_crm.definition_crm_nbr_paid_sale_order',
    name: 'Paid Sales Orders',
    description: 'Based on the invoice date',
    computationMode: 'count',
    condition: 'higher',
    monetary: false,
    suffix: 'orders',
    model: INVOICE_REPORT,
    field: null,
    fieldDate: INVOICE_DATE,
    domain: PAID_OUT_INVOICE_DOMAIN,
    batchMode: true,
    batchDistinctiveField: INVOICE_USER,
    batchUserExpression: USER_ID,
  },
  {
    // :102-116: Odoo leaves computation_mode at 'count' although a field is set.
    xmlid: 'gamification_sale_crm.definition_crm_tot_paid_sale_order',
    name: 'Total Paid Sales Orders',
    description: 'Based on the invoice date',
    computationMode: 'count',
    condition: 'higher',
    monetary: true,
    suffix: null,
    model: INVOICE_REPORT,
    field: 'account.field_account_invoice_report__price_subtotal',
    fieldDate: INVOICE_DATE,
    domain: PAID_OUT_INVOICE_DOMAIN,
    batchMode: true,
    batchDistinctiveField: INVOICE_USER,
    batchUserExpression: USER_ID,
  },
  {
    // :117-129
    xmlid: 'gamification_sale_crm.definition_crm_nbr_customer_refunds',
    name: 'Customer Credit Notes',
    description: 'Add credit note to the least customers (lower than)',
    computationMode: 'count',
    condition: 'lower',
    monetary: false,
    suffix: 'invoices',
    model: INVOICE_REPORT,
    field: null,
    fieldDate: INVOICE_DATE,
    domain: OUT_REFUND_DOMAIN,
    batchMode: true,
    batchDistinctiveField: INVOICE_USER,
    batchUserExpression: USER_ID,
  },
  {
    // :130-147
    xmlid: 'gamification_sale_crm.definition_crm_tot_customer_refunds',
    name: 'Total Customer Credit Notes',
    description:
      'The total credit note value is negative. Validated when higher (min credit note value).',
    computationMode: 'sum',
    condition: 'higher',
    monetary: true,
    suffix: null,
    model: INVOICE_REPORT,
    field: 'account.field_account_invoice_report__price_subtotal',
    fieldDate: INVOICE_DATE,
    domain: OUT_REFUND_DOMAIN,
    batchMode: true,
    batchDistinctiveField: INVOICE_USER,
    batchUserExpression: USER_ID,
  },
];

/** The definition with this xmlid, or null. */
export function findGoalDefinition(xmlid: string): GoalDefinition | null {
  return CRM_GOAL_DEFINITIONS.find((definition) => definition.xmlid === xmlid) ?? null;
}

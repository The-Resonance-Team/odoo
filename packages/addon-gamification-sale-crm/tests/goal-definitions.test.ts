// Odoo 20 source: gamification.goal.definition records in
// odoo-old/addons/gamification_sale_crm/data/gamification_sale_crm_data.xml
// (pinned 67611077d3ee). Each expected object repeats the XML record, with the
// model defaults applied (condition 'higher'); the refs are the resolved
// xmlids and the domains are the XML domain expressions.
import { describe, expect, test } from 'bun:test';

import { CRM_GOAL_DEFINITIONS, findGoalDefinition } from '../index';

describe('CRM goal definitions', () => {
  test('the addon declares ten goal definitions with unique xmlids', () => {
    expect(CRM_GOAL_DEFINITIONS).toHaveLength(10);
    expect(new Set(CRM_GOAL_DEFINITIONS.map((definition) => definition.xmlid)).size).toBe(10);
  });

  test('definition_crm_tot_invoices', () => {
    expect(findGoalDefinition('gamification_sale_crm.definition_crm_tot_invoices')).toEqual({
      xmlid: 'gamification_sale_crm.definition_crm_tot_invoices',
      name: 'Total Invoiced',
      description: '',
      computationMode: 'sum',
      condition: 'higher',
      monetary: true,
      suffix: null,
      model: 'account.model_account_invoice_report',
      field: 'account.field_account_invoice_report__price_subtotal',
      fieldDate: 'account.field_account_invoice_report__invoice_date',
      domain: [
        ['state', '!=', 'cancel'],
        ['move_type', '=', 'out_invoice'],
      ],
      batchMode: true,
      batchDistinctiveField: 'account.field_account_invoice_report__invoice_user_id',
      batchUserExpression: 'user.id',
    });
  });

  test('definition_crm_nbr_new_leads', () => {
    expect(findGoalDefinition('gamification_sale_crm.definition_crm_nbr_new_leads')).toEqual({
      xmlid: 'gamification_sale_crm.definition_crm_nbr_new_leads',
      name: 'New Leads',
      description: 'Based on the creation date',
      computationMode: 'count',
      condition: 'higher',
      monetary: false,
      suffix: 'leads',
      model: 'crm.model_crm_lead',
      field: null,
      fieldDate: 'crm.field_crm_lead__create_date',
      domain: ['|', ['type', '=', 'lead'], ['type', '=', 'opportunity']],
      batchMode: true,
      batchDistinctiveField: 'crm.field_crm_lead__user_id',
      batchUserExpression: 'user.id',
    });
  });

  test('definition_crm_lead_delay_open', () => {
    expect(findGoalDefinition('gamification_sale_crm.definition_crm_lead_delay_open')).toEqual({
      xmlid: 'gamification_sale_crm.definition_crm_lead_delay_open',
      name: 'Time to Qualify a Lead',
      description: 'The average number of days to open the case (lower than)',
      computationMode: 'sum',
      condition: 'lower',
      monetary: false,
      suffix: 'days',
      model: 'crm.model_crm_lead',
      field: 'crm.field_crm_lead__day_close',
      fieldDate: 'crm.field_crm_lead__date_closed',
      domain: [['type', '=', 'lead']],
      batchMode: true,
      batchDistinctiveField: 'crm.field_crm_lead__user_id',
      batchUserExpression: 'user.id',
    });
  });

  test('definition_crm_lead_delay_close', () => {
    expect(findGoalDefinition('gamification_sale_crm.definition_crm_lead_delay_close')).toEqual({
      xmlid: 'gamification_sale_crm.definition_crm_lead_delay_close',
      name: 'Days to Close a Deal',
      description: 'The average number of days to close the case (lower than)',
      computationMode: 'sum',
      condition: 'lower',
      monetary: false,
      suffix: 'days',
      model: 'crm.model_crm_lead',
      field: 'crm.field_crm_lead__day_open',
      fieldDate: 'crm.field_crm_lead__date_open',
      domain: [],
      batchMode: true,
      batchDistinctiveField: 'crm.field_crm_lead__user_id',
      batchUserExpression: 'user.id',
    });
  });

  test('definition_crm_nbr_new_opportunities', () => {
    expect(
      findGoalDefinition('gamification_sale_crm.definition_crm_nbr_new_opportunities'),
    ).toEqual({
      xmlid: 'gamification_sale_crm.definition_crm_nbr_new_opportunities',
      name: 'New Opportunities',
      description: 'Based on the opening date',
      computationMode: 'count',
      condition: 'higher',
      monetary: false,
      suffix: 'opportunities',
      model: 'crm.model_crm_lead',
      field: null,
      fieldDate: 'crm.field_crm_lead__date_open',
      domain: [['type', '=', 'opportunity']],
      batchMode: true,
      batchDistinctiveField: 'crm.field_crm_lead__user_id',
      batchUserExpression: 'user.id',
    });
  });

  test('definition_crm_nbr_sale_order_created', () => {
    expect(
      findGoalDefinition('gamification_sale_crm.definition_crm_nbr_sale_order_created'),
    ).toEqual({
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
      domain: [['state', 'not in', ['draft', 'sent', 'cancel']]],
      batchMode: true,
      batchDistinctiveField: 'sale.field_sale_order__user_id',
      batchUserExpression: 'user.id',
    });
  });

  test('definition_crm_nbr_paid_sale_order', () => {
    expect(findGoalDefinition('gamification_sale_crm.definition_crm_nbr_paid_sale_order')).toEqual({
      xmlid: 'gamification_sale_crm.definition_crm_nbr_paid_sale_order',
      name: 'Paid Sales Orders',
      description: 'Based on the invoice date',
      computationMode: 'count',
      condition: 'higher',
      monetary: false,
      suffix: 'orders',
      model: 'account.model_account_invoice_report',
      field: null,
      fieldDate: 'account.field_account_invoice_report__invoice_date',
      domain: [
        ['payment_state', 'in', ['paid', 'in_payment']],
        ['move_type', '=', 'out_invoice'],
      ],
      batchMode: true,
      batchDistinctiveField: 'account.field_account_invoice_report__invoice_user_id',
      batchUserExpression: 'user.id',
    });
  });

  test('definition_crm_tot_paid_sale_order keeps the XML count mode despite its field', () => {
    expect(findGoalDefinition('gamification_sale_crm.definition_crm_tot_paid_sale_order')).toEqual({
      xmlid: 'gamification_sale_crm.definition_crm_tot_paid_sale_order',
      name: 'Total Paid Sales Orders',
      description: 'Based on the invoice date',
      computationMode: 'count',
      condition: 'higher',
      monetary: true,
      suffix: null,
      model: 'account.model_account_invoice_report',
      field: 'account.field_account_invoice_report__price_subtotal',
      fieldDate: 'account.field_account_invoice_report__invoice_date',
      domain: [
        ['payment_state', 'in', ['paid', 'in_payment']],
        ['move_type', '=', 'out_invoice'],
      ],
      batchMode: true,
      batchDistinctiveField: 'account.field_account_invoice_report__invoice_user_id',
      batchUserExpression: 'user.id',
    });
  });

  test('definition_crm_nbr_customer_refunds', () => {
    expect(findGoalDefinition('gamification_sale_crm.definition_crm_nbr_customer_refunds')).toEqual(
      {
        xmlid: 'gamification_sale_crm.definition_crm_nbr_customer_refunds',
        name: 'Customer Credit Notes',
        description: 'Add credit note to the least customers (lower than)',
        computationMode: 'count',
        condition: 'lower',
        monetary: false,
        suffix: 'invoices',
        model: 'account.model_account_invoice_report',
        field: null,
        fieldDate: 'account.field_account_invoice_report__invoice_date',
        domain: [
          ['state', '!=', 'cancel'],
          ['move_type', '=', 'out_refund'],
        ],
        batchMode: true,
        batchDistinctiveField: 'account.field_account_invoice_report__invoice_user_id',
        batchUserExpression: 'user.id',
      },
    );
  });

  test('definition_crm_tot_customer_refunds', () => {
    expect(findGoalDefinition('gamification_sale_crm.definition_crm_tot_customer_refunds')).toEqual(
      {
        xmlid: 'gamification_sale_crm.definition_crm_tot_customer_refunds',
        name: 'Total Customer Credit Notes',
        description:
          'The total credit note value is negative. Validated when higher (min credit note value).',
        computationMode: 'sum',
        condition: 'higher',
        monetary: true,
        suffix: null,
        model: 'account.model_account_invoice_report',
        field: 'account.field_account_invoice_report__price_subtotal',
        fieldDate: 'account.field_account_invoice_report__invoice_date',
        domain: [
          ['state', '!=', 'cancel'],
          ['move_type', '=', 'out_refund'],
        ],
        batchMode: true,
        batchDistinctiveField: 'account.field_account_invoice_report__invoice_user_id',
        batchUserExpression: 'user.id',
      },
    );
  });

  test('an unknown xmlid has no definition', () => {
    expect(findGoalDefinition('gamification_sale_crm.missing')).toBeNull();
  });
});

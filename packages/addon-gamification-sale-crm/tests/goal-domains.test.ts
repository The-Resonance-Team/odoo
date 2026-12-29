// Odoo 20 source: the domain field of each gamification.goal.definition
// record in odoo-old/addons/gamification_sale_crm/data/gamification_sale_crm_data.xml
// (pinned 67611077d3ee). The goal engine applies these domains with
// _read_group or search_count, so NULL fields are excluded by negated leaves.
import { describe, expect, test } from 'bun:test';

import { findGoalDefinition, matchesDomain, type Domain } from '../index';

function domainOf(xmlid: string): Domain {
  const definition = findGoalDefinition(xmlid);
  if (definition === null) {
    throw new Error(`missing goal definition ${xmlid}`);
  }
  return definition.domain;
}

describe('CRM goal definition domains', () => {
  test('Total Invoiced counts non-cancelled customer invoices', () => {
    const domain = domainOf('gamification_sale_crm.definition_crm_tot_invoices');
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_invoice' })).toBe(true);
    expect(matchesDomain(domain, { state: 'cancel', move_type: 'out_invoice' })).toBe(false);
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_refund' })).toBe(false);
    expect(matchesDomain(domain, { state: null, move_type: 'out_invoice' })).toBe(false);
  });

  test('New Leads counts leads and opportunities', () => {
    const domain = domainOf('gamification_sale_crm.definition_crm_nbr_new_leads');
    expect(matchesDomain(domain, { type: 'lead' })).toBe(true);
    expect(matchesDomain(domain, { type: 'opportunity' })).toBe(true);
    expect(matchesDomain(domain, { type: 'other' })).toBe(false);
  });

  test('Time to Qualify a Lead counts only leads', () => {
    const domain = domainOf('gamification_sale_crm.definition_crm_lead_delay_open');
    expect(matchesDomain(domain, { type: 'lead' })).toBe(true);
    expect(matchesDomain(domain, { type: 'opportunity' })).toBe(false);
  });

  test('Days to Close a Deal has no filter', () => {
    const domain = domainOf('gamification_sale_crm.definition_crm_lead_delay_close');
    expect(domain).toEqual([]);
    expect(matchesDomain(domain, {})).toBe(true);
    expect(matchesDomain(domain, { type: 'opportunity' })).toBe(true);
  });

  test('New Opportunities counts only opportunities', () => {
    const domain = domainOf('gamification_sale_crm.definition_crm_nbr_new_opportunities');
    expect(matchesDomain(domain, { type: 'opportunity' })).toBe(true);
    expect(matchesDomain(domain, { type: 'lead' })).toBe(false);
  });

  test('New Sales Orders counts every state but draft, sent and cancel', () => {
    const domain = domainOf('gamification_sale_crm.definition_crm_nbr_sale_order_created');
    expect(matchesDomain(domain, { state: 'sale' })).toBe(true);
    expect(matchesDomain(domain, { state: 'done' })).toBe(true);
    for (const state of ['draft', 'sent', 'cancel']) {
      expect(matchesDomain(domain, { state })).toBe(false);
    }
    expect(matchesDomain(domain, { state: null })).toBe(false);
  });

  test('Paid Sales Orders counts paid customer invoices', () => {
    const domain = domainOf('gamification_sale_crm.definition_crm_nbr_paid_sale_order');
    expect(matchesDomain(domain, { payment_state: 'paid', move_type: 'out_invoice' })).toBe(true);
    expect(matchesDomain(domain, { payment_state: 'in_payment', move_type: 'out_invoice' })).toBe(
      true,
    );
    expect(matchesDomain(domain, { payment_state: 'not_paid', move_type: 'out_invoice' })).toBe(
      false,
    );
    expect(matchesDomain(domain, { payment_state: 'paid', move_type: 'out_refund' })).toBe(false);
  });

  test('Total Paid Sales Orders shares the paid customer invoice domain', () => {
    expect(domainOf('gamification_sale_crm.definition_crm_tot_paid_sale_order')).toEqual(
      domainOf('gamification_sale_crm.definition_crm_nbr_paid_sale_order'),
    );
  });

  test('Customer Credit Notes counts non-cancelled customer refunds', () => {
    const domain = domainOf('gamification_sale_crm.definition_crm_nbr_customer_refunds');
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_refund' })).toBe(true);
    expect(matchesDomain(domain, { state: 'cancel', move_type: 'out_refund' })).toBe(false);
    expect(matchesDomain(domain, { state: 'posted', move_type: 'out_invoice' })).toBe(false);
  });

  test('Total Customer Credit Notes shares the customer refund domain', () => {
    expect(domainOf('gamification_sale_crm.definition_crm_tot_customer_refunds')).toEqual(
      domainOf('gamification_sale_crm.definition_crm_nbr_customer_refunds'),
    );
  });
});

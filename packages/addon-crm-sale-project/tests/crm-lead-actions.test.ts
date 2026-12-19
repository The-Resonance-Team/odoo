// Odoo 20 source: odoo-old/addons/crm_sale_project/models/crm_lead.py:85-110
// (action_view_project_ids and _prepare_opportunity_quotation_context). Odoo
// case: test_crm_sale_project.py test_sale_order_project_opportunity_link
// expects a sale order created after two projects to default to the most
// recent one.
import { describe, expect, test } from 'bun:test';

import {
  computeOpportunityQuotationProjectContext,
  computeProjectViewAction,
  type ProjectCreateContext,
} from '../index';

const context: ProjectCreateContext = {
  default_company_id: 1n,
  default_lead_id: 7n,
  default_partner_id: 3n,
  default_allow_billable: true,
  default_reinvoiced_sale_order_id: null,
  default_sale_line_id: null,
  lead_company_id: 1n,
};

describe('computeProjectViewAction (crm_lead.py:85-101)', () => {
  test('one project opens its tasks action with the lead context', () => {
    expect(
      computeProjectViewAction({ projectCount: 1, projectIds: [5n], createContext: context }),
    ).toEqual({
      kind: 'tasks',
      projectId: 5n,
      context,
    });
  });

  test('several projects open the project list with the lead domain', () => {
    expect(
      computeProjectViewAction({ projectCount: 2, projectIds: [5n, 6n], createContext: context }),
    ).toEqual({
      kind: 'project-list',
      domain: ['|', ['lead_id', '=', 7n], ['id', 'in', [5n, 6n]]],
      context,
    });
  });

  test('no project opens the list with an empty id domain', () => {
    expect(
      computeProjectViewAction({ projectCount: 0, projectIds: [], createContext: context }),
    ).toEqual({
      kind: 'project-list',
      domain: ['|', ['lead_id', '=', 7n], ['id', 'in', []]],
      context,
    });
  });
});

describe('computeOpportunityQuotationProjectContext (crm_lead.py:103-110)', () => {
  test('adds is_sale_order and the last project as default', () => {
    // test_sale_order_project_opportunity_link: the sale order defaults to the
    // most recent project (projects[1]).
    expect(computeOpportunityQuotationProjectContext({ active_test: true }, [5n, 6n])).toEqual({
      active_test: true,
      is_sale_order: true,
      default_project_id: 6n,
    });
  });

  test('no project gives a false default and the base context is kept', () => {
    expect(computeOpportunityQuotationProjectContext({ default_partner_id: 3n }, [])).toEqual({
      default_partner_id: 3n,
      is_sale_order: true,
      default_project_id: null,
    });
  });

  test('the base context is not mutated', () => {
    const base = { active_test: true };
    computeOpportunityQuotationProjectContext(base, [5n]);
    expect(base).toEqual({ active_test: true });
  });
});

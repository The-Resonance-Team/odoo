// Odoo 20 source:
// odoo-old/addons/crm_sale_project/wizard/project_template_create_wizard.py:7-46
// (customer_action, is_customer_action_visible, action_open_template_view and
// action_create_project_from_lead). The partner assignment reuses
// crm.lead._handle_partner_assignment through @odoo/addon-crm.
import { describe, expect, test } from 'bun:test';

import {
  CUSTOMER_ACTIONS,
  DEFAULT_CUSTOMER_ACTION,
  isCustomerActionVisible,
  mergeTemplateViewContext,
  planCustomerAction,
  planProjectCreation,
} from '../index';

describe('customer_action (project_template_create_wizard.py:7-11)', () => {
  test('the selection values and labels match Odoo', () => {
    expect(CUSTOMER_ACTIONS).toEqual([
      { value: 'create', label: 'Create a new customer' },
      { value: 'exist', label: 'Link to an existing customer' },
      { value: 'nothing', label: 'Do not link to a customer' },
    ]);
  });

  test('the default is create', () => {
    expect(DEFAULT_CUSTOMER_ACTION).toBe('create');
  });
});

describe('isCustomerActionVisible (project_template_create_wizard.py:14-16)', () => {
  test('visible when the context has no default partner', () => {
    expect(isCustomerActionVisible(null)).toBe(true);
  });

  test('hidden when the context carries a default partner', () => {
    expect(isCustomerActionVisible(3n)).toBe(false);
  });
});

describe('mergeTemplateViewContext (project_template_create_wizard.py:18-24)', () => {
  test('a lead in the context is copied with its partner', () => {
    expect(
      mergeTemplateViewContext({ default_name: 'Deal' }, { leadId: 7n, partnerId: 3n }),
    ).toEqual({ default_name: 'Deal', default_lead_id: 7n, default_partner_id: 3n });
  });

  test('an empty partner stays False (null)', () => {
    expect(mergeTemplateViewContext({}, { leadId: 7n, partnerId: null })).toEqual({
      default_lead_id: 7n,
      default_partner_id: null,
    });
  });

  test('without a lead the action context is unchanged', () => {
    expect(
      mergeTemplateViewContext({ default_name: 'Deal' }, { leadId: null, partnerId: 3n }),
    ).toEqual({
      default_name: 'Deal',
    });
  });
});

describe('planCustomerAction (project_template_create_wizard.py:31-35)', () => {
  test('create assigns a created partner to the lead and the wizard', () => {
    expect(
      planCustomerAction({
        customerAction: 'create',
        leadPartnerId: null,
        wizardPartnerId: null,
        createdPartnerId: 9n,
      }),
    ).toEqual({ wizardPartnerId: 9n, leadPartnerId: 9n });
  });

  test('create keeps an existing lead partner', () => {
    expect(
      planCustomerAction({
        customerAction: 'create',
        leadPartnerId: 4n,
        wizardPartnerId: null,
        createdPartnerId: 9n,
      }),
    ).toEqual({ wizardPartnerId: 4n, leadPartnerId: 4n });
  });

  test('exist forces the wizard partner on the lead', () => {
    expect(
      planCustomerAction({
        customerAction: 'exist',
        leadPartnerId: 4n,
        wizardPartnerId: 8n,
        createdPartnerId: null,
      }),
    ).toEqual({ wizardPartnerId: 8n, leadPartnerId: 8n });
  });

  test('exist also creates the link when the lead has no partner', () => {
    expect(
      planCustomerAction({
        customerAction: 'exist',
        leadPartnerId: null,
        wizardPartnerId: 8n,
        createdPartnerId: null,
      }),
    ).toEqual({ wizardPartnerId: 8n, leadPartnerId: 8n });
  });

  test('nothing leaves the lead untouched and keeps the wizard partner', () => {
    expect(
      planCustomerAction({
        customerAction: 'nothing',
        leadPartnerId: 4n,
        wizardPartnerId: 8n,
        createdPartnerId: 9n,
      }),
    ).toEqual({ wizardPartnerId: 8n, leadPartnerId: null });
  });
});

describe('planProjectCreation (project_template_create_wizard.py:37-45)', () => {
  test('a template is used when set', () => {
    expect(
      planProjectCreation({ templateId: 5n, name: 'Project', partnerId: 3n, companyId: 1n }),
    ).toEqual({ kind: 'template', templateId: 5n });
  });

  test('without a template the direct values are the wizard name, partner and lead company', () => {
    expect(
      planProjectCreation({ templateId: null, name: 'Project', partnerId: 3n, companyId: 1n }),
    ).toEqual({
      kind: 'direct',
      values: { name: 'Project', partnerId: 3n, companyId: 1n },
    });
  });
});

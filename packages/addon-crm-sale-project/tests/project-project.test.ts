// Odoo 20 source: odoo-old/addons/crm_sale_project/models/project_project.py:9-31
// (default_get, _get_template_default_context_whitelist and action_view_lead).
import { describe, expect, test } from 'bun:test';

import {
  computeLeadAction,
  computeProjectDefaults,
  extendTemplateDefaultContextWhitelist,
} from '../index';

describe('computeProjectDefaults (project_project.py:9-14)', () => {
  test('a lead in the context forces allow_billable', () => {
    expect(computeProjectDefaults({ name: 'Project' }, 7n)).toEqual({
      name: 'Project',
      allow_billable: true,
    });
  });

  test('without a lead the defaults are unchanged', () => {
    expect(computeProjectDefaults({ name: 'Project', allow_billable: false }, null)).toEqual({
      name: 'Project',
      allow_billable: false,
    });
  });

  test('the input defaults are not mutated', () => {
    const defaults = { name: 'Project' };
    computeProjectDefaults(defaults, 7n);
    expect(defaults).toEqual({ name: 'Project' });
  });
});

describe('extendTemplateDefaultContextWhitelist (project_project.py:16-21)', () => {
  test('lead_id is added after the inherited whitelist', () => {
    // The Odoo 20 chain: project allow_milestones, sale_project allow_billable
    // and from_sale_order_action, sale_timesheet allow_timesheets.
    expect(
      extendTemplateDefaultContextWhitelist([
        'allow_milestones',
        'allow_billable',
        'from_sale_order_action',
        'allow_timesheets',
      ]),
    ).toEqual([
      'allow_milestones',
      'allow_billable',
      'from_sale_order_action',
      'allow_timesheets',
      'lead_id',
    ]);
  });

  test('an empty whitelist becomes just lead_id', () => {
    expect(extendTemplateDefaultContextWhitelist([])).toEqual(['lead_id']);
  });
});

describe('computeLeadAction (project_project.py:23-31)', () => {
  test('opens the linked lead form without create', () => {
    expect(computeLeadAction(7n)).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'crm.lead',
      view_mode: 'form',
      res_id: 7n,
      context: { create: false },
    });
  });

  test('an empty lead id is False in Odoo, null here', () => {
    expect(computeLeadAction(null).res_id).toBeNull();
  });
});

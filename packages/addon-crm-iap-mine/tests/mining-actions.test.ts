import { describe, expect, test } from 'bun:test';

import {
  buildReopenModalAction,
  computeSubmitOutcome,
  enrichmentTemplateValues,
  miningActionDomain,
  miningLeadVals,
  resetToDraft,
} from '../index';

describe('action values (:265-310)', () => {
  test('draft resets name and state', () => {
    expect(resetToDraft()).toEqual({ name: 'New', state: 'draft' });
  });

  test('submit branches', () => {
    expect(computeSubmitOutcome({ hasResults: true, leadType: 'lead', isModal: false })).toEqual({
      kind: 'leadAction',
    });
    expect(
      computeSubmitOutcome({ hasResults: true, leadType: 'opportunity', isModal: true }),
    ).toEqual({ kind: 'opportunityAction' });
    expect(computeSubmitOutcome({ hasResults: false, leadType: 'lead', isModal: true })).toEqual({
      kind: 'reopenModal',
    });
    expect(computeSubmitOutcome({ hasResults: false, leadType: 'lead', isModal: false })).toEqual({
      kind: 'reload',
    });
  });

  test('reopen modal action keeps the context and forces edit', () => {
    expect(buildReopenModalAction(7n, { default_x: 1, edit: false })).toEqual({
      name: 'Generate Leads',
      res_model: 'crm.iap.lead.mining.request',
      views: [[false, 'form']],
      target: 'new',
      type: 'ir.actions.act_window',
      res_id: 7n,
      context: { default_x: 1, edit: true },
    });
  });

  test('lead and opportunity action domains', () => {
    expect(miningActionDomain([4n, 5n], 'lead')).toEqual([
      ['id', 'in', [4n, 5n]],
      ['type', '=', 'lead'],
    ]);
    expect(miningActionDomain([], 'opportunity')).toEqual([
      ['id', 'in', []],
      ['type', '=', 'opportunity'],
    ]);
  });
});

describe('_create_leads_from_response values (:230-263)', () => {
  const country = { id: 1n, name: 'Germany' };

  test('template values add the flavor text, country and zip', () => {
    expect(enrichmentTemplateValues({ name: 'Heinrich GmbH', zip: '41179' }, country)).toEqual({
      name: 'Heinrich GmbH',
      zip: '41179',
      flavor_text: 'Opportunity created by Odoo Lead Generation',
      country: 'Germany',
      zip_code: '41179',
      country_id: 1n,
    });
    expect(enrichmentTemplateValues({}, null)).toEqual({
      flavor_text: 'Opportunity created by Odoo Lead Generation',
      country: null,
      zip_code: null,
      country_id: null,
    });
  });

  test('mining lead vals add the request link', () => {
    const vals = miningLeadVals(
      {
        requestId: 7n,
        leadType: 'lead',
        teamId: 20n,
        tagIds: [4n],
        userId: 30n,
        countries: [{ id: 1n, code: 'DE' }],
        states: [{ id: 10n, code: 'st', countryId: 1n }],
      },
      { name: 'Heinrich GmbH', country_code: 'DE', state_code: 'st', duns: '123456789' },
    );
    expect(vals.lead_mining_request_id).toBe(7n);
    expect(vals.name).toBe("Heinrich GmbH's opportunity");
    expect(vals.country_id).toBe(1n);
    expect(vals.state_id).toBe(10n);
  });
});

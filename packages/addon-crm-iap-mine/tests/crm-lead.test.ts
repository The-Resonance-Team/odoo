import { describe, expect, test } from 'bun:test';

import { actionGenerateLeads, LEAD_MINING_REQUEST_FIELD, mergeGetFields } from '../index';

describe('crm.lead extension (crm_iap_mine/models/crm_lead.py)', () => {
  test('merge fields append the mining request link', () => {
    expect(mergeGetFields(['name', 'partner_id'])).toEqual([
      'name',
      'partner_id',
      LEAD_MINING_REQUEST_FIELD,
    ]);
    expect(mergeGetFields([])).toEqual([LEAD_MINING_REQUEST_FIELD]);
  });

  test('generate leads opens a new mining request in a modal', () => {
    expect(actionGenerateLeads()).toEqual({
      name: 'Need help reaching your target?',
      type: 'ir.actions.act_window',
      res_model: 'crm.iap.lead.mining.request',
      target: 'new',
      views: [[false, 'form']],
      context: { is_modal: true },
    });
  });
});

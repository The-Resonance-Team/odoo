import { describe, expect, test } from 'bun:test';

import { buildRedirectToLeadsAndOpportunitiesAction } from '../index';

describe('buildRedirectToLeadsAndOpportunitiesAction', () => {
  test('leads variant', () => {
    const action = buildRedirectToLeadsAndOpportunitiesAction({
      useLeads: true,
      mailings: [{ model: 'mailing.mailing', id: 7 }],
    });
    expect(action.name).toBe('Leads Analysis');
    expect(action.help).toContain('No Leads yet!');
    expect(action.domain).toEqual([['utm_reference', 'in', ['mailing.mailing,7']]]);
    expect(action.context.active_test).toBe(false);
    expect(action.view_mode).toBe('list,pivot,graph,form');
  });

  test('opportunities variant', () => {
    const action = buildRedirectToLeadsAndOpportunitiesAction({
      useLeads: false,
      mailings: [
        { model: 'mailing.mailing', id: 1 },
        { model: 'mailing.mailing', id: 2 },
      ],
    });
    expect(action.help).toContain('No Opportunities yet!');
    expect(action.domain[0][2]).toEqual(['mailing.mailing,1', 'mailing.mailing,2']);
  });
});

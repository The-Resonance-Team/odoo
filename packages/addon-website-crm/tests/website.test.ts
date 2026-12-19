// Ports the website_crm website domain. No Odoo test covers it; the cases
// derive from website.py:10-13 and the crm.group_use_lead group.
import { describe, expect, test } from 'bun:test';

import { computeCrmDefaultTeamDomain } from '../index';

describe('website._get_crm_default_team_domain (website.py:10-13)', () => {
  test('without the Leads group only opportunity teams are selectable', () => {
    expect(computeCrmDefaultTeamDomain(false)).toEqual([
      { op: 'condition', field: 'use_opportunities', operator: '=', value: true },
    ]);
  });

  test('with the Leads group lead teams are selectable', () => {
    expect(computeCrmDefaultTeamDomain(true)).toEqual([
      { op: 'condition', field: 'use_leads', operator: '=', value: true },
    ]);
  });
});

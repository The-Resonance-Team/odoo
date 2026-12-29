// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/controllers/main.py
import { describe, expect, test } from 'bun:test';

import {
  activityTypesDomain,
  appendDomain,
  buildCreateDateDomain,
  isPortalRecordType,
  myLeadDomain,
  myOpportunityDomain,
  OPPORTUNITY_STAGES_ORDER,
  opportunityStagesDomain,
  PORTAL_LEADS_SORTINGS,
  PORTAL_OPPORTUNITIES_SORTINGS,
  preparePortalCounterValues,
  resolveOpportunityFilter,
  resolveSorting,
} from '../index';

describe('portal domains (:24-41)', () => {
  test('my leads and my opportunities are the assigned partner tree plus type', () => {
    expect(myLeadDomain(7n)).toEqual([
      ['partner_assigned_id', 'child_of', 7n],
      ['type', '=', 'lead'],
    ]);
    expect(myOpportunityDomain(7n)).toEqual([
      ['partner_assigned_id', 'child_of', 7n],
      ['type', '=', 'opportunity'],
    ]);
  });

  test('the counters map to crm.lead domains, others fall back', () => {
    expect(preparePortalCounterValues('lead_count', 7n)).toEqual({
      model: 'crm.lead',
      domain: myLeadDomain(7n),
      access: 'read',
    });
    expect(preparePortalCounterValues('opp_count', 7n)?.domain).toEqual(myOpportunityDomain(7n));
    expect(preparePortalCounterValues('other', 7n)).toBeNull();
  });
});

describe('sortings (:49-58, :106-118)', () => {
  test('both pages default to the newest', () => {
    expect(resolveSorting(PORTAL_LEADS_SORTINGS, null)).toEqual({
      sortby: 'date',
      order: 'create_date desc',
    });
    expect(resolveSorting(PORTAL_OPPORTUNITIES_SORTINGS, null).order).toBe('create_date desc');
  });

  test('the chosen sorting wins', () => {
    expect(resolveSorting(PORTAL_OPPORTUNITIES_SORTINGS, 'revenue')).toEqual({
      sortby: 'revenue',
      order: 'expected_revenue desc',
    });
  });

  test('an unknown sorting is an error, like the KeyError', () => {
    expect(() => resolveSorting(PORTAL_LEADS_SORTINGS, 'nope')).toThrow('unknown sorting: nope');
  });
});

describe('opportunity filters (:94-124)', () => {
  const input = { today: '2026-12-24', userId: 3n };

  test('all is the default with an empty domain', () => {
    expect(resolveOpportunityFilter(null, input)).toEqual({
      filterby: 'all',
      label: 'Active',
      domain: [],
      useArchived: false,
    });
  });

  test('no activities uses the current user and non-won stages', () => {
    expect(resolveOpportunityFilter('no_activities', input).domain).toEqual([
      ['activity_ids', 'not any', [['user_id', '=', 3n]]],
      ['stage_id.is_won', '=', false],
    ]);
  });

  test('the activity date filters compare with today', () => {
    expect(resolveOpportunityFilter('overdue', input).domain).toEqual([
      ['activity_date_deadline', '<', '2026-12-24'],
    ]);
    expect(resolveOpportunityFilter('today', input).domain).toEqual([
      ['activity_date_deadline', '=', '2026-12-24'],
    ]);
    expect(resolveOpportunityFilter('future', input).domain).toEqual([
      ['activity_date_deadline', '>', '2026-12-24'],
    ]);
  });

  test('won and lost filter on won_status, lost searching archived records', () => {
    expect(resolveOpportunityFilter('won', input)).toEqual({
      filterby: 'won',
      label: 'Won',
      domain: [['won_status', '=', 'won']],
      useArchived: false,
    });
    expect(resolveOpportunityFilter('lost', input).useArchived).toBe(true);
  });

  test('an unknown filter is an error', () => {
    expect(() => resolveOpportunityFilter('nope', input)).toThrow('unknown filterby: nope');
  });
});

describe('date window (:60-61, :126-127)', () => {
  test('both bounds are required', () => {
    expect(buildCreateDateDomain(null, null)).toEqual([]);
    expect(buildCreateDateDomain('2026-01-01', null)).toEqual([]);
  });

  test('creation is strictly after the start and up to the end', () => {
    expect(buildCreateDateDomain('2026-01-01', '2026-02-01')).toEqual([
      ['create_date', '>', '2026-01-01'],
      ['create_date', '<=', '2026-02-01'],
    ]);
  });
});

describe('opportunity page values (:161-176)', () => {
  test('stages are not won, shared or the lead team, with Odoo order', () => {
    expect(opportunityStagesDomain(4n)).toEqual([
      ['is_won', '!=', true],
      '|',
      ['team_ids', '=', false],
      ['team_ids', 'in', 4n],
    ]);
    expect(OPPORTUNITY_STAGES_ORDER).toBe('sequence desc, name desc, id desc');
  });

  test('activity types are the lead model or global', () => {
    expect(activityTypesDomain('crm.lead')).toEqual([
      '|',
      ['res_model', '=', 'crm.lead'],
      ['res_model', '=', false],
    ]);
  });

  test('the type guards compare exactly', () => {
    expect(isPortalRecordType('lead', 'lead')).toBe(true);
    expect(isPortalRecordType('opportunity', 'lead')).toBe(false);
  });

  test('a filter domain is appended in place of domain +=', () => {
    expect(appendDomain([['type', '=', 'opportunity']], [['won_status', '=', 'won']])).toEqual([
      ['type', '=', 'opportunity'],
      ['won_status', '=', 'won'],
    ]);
  });
});

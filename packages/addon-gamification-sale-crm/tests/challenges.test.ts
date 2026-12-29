// Odoo 20 source: gamification.challenge and gamification.challenge.line
// records in odoo-old/addons/gamification_sale_crm/data/gamification_sale_crm_data.xml
// (pinned 67611077d3ee). Each expected object repeats the XML record, with the
// sequence default applied; user_domain is the salesman group filter.
import { describe, expect, test } from 'bun:test';

import {
  buildChallengeUserDomain,
  CRM_CHALLENGE_LINES,
  CRM_CHALLENGES,
  findChallenge,
  getChallengeLines,
  matchesDomain,
} from '../index';

describe('CRM challenges', () => {
  test('the addon declares two challenges with unique xmlids', () => {
    expect(CRM_CHALLENGES).toHaveLength(2);
    expect(new Set(CRM_CHALLENGES.map((challenge) => challenge.xmlid)).size).toBe(2);
  });

  test('challenge_crm_sale', () => {
    expect(findChallenge('gamification_sale_crm.challenge_crm_sale')).toEqual({
      xmlid: 'gamification_sale_crm.challenge_crm_sale',
      name: 'Monthly Sales Targets',
      period: 'monthly',
      visibilityMode: 'ranking',
      userGroup: 'sales_team.group_sale_salesman',
      reportMessageFrequency: 'weekly',
    });
  });

  test('challenge_crm_marketing', () => {
    expect(findChallenge('gamification_sale_crm.challenge_crm_marketing')).toEqual({
      xmlid: 'gamification_sale_crm.challenge_crm_marketing',
      name: 'Lead Acquisition',
      period: 'monthly',
      visibilityMode: 'ranking',
      userGroup: 'sales_team.group_sale_salesman',
      reportMessageFrequency: 'weekly',
    });
  });

  test('an unknown xmlid has no challenge', () => {
    expect(findChallenge('gamification_sale_crm.missing')).toBeNull();
  });
});

describe('CRM challenge lines', () => {
  test('the addon declares four lines with unique xmlids', () => {
    expect(CRM_CHALLENGE_LINES).toHaveLength(4);
    expect(new Set(CRM_CHALLENGE_LINES.map((line) => line.xmlid)).size).toBe(4);
  });

  test('line_crm_sale1', () => {
    expect(
      CRM_CHALLENGE_LINES.find((line) => line.xmlid === 'gamification_sale_crm.line_crm_sale1'),
    ).toEqual({
      xmlid: 'gamification_sale_crm.line_crm_sale1',
      challenge: 'gamification_sale_crm.challenge_crm_sale',
      definition: 'gamification_sale_crm.definition_crm_tot_invoices',
      targetGoal: 20000,
      sequence: 1,
    });
  });

  test('line_crm_marketing1', () => {
    expect(
      CRM_CHALLENGE_LINES.find(
        (line) => line.xmlid === 'gamification_sale_crm.line_crm_marketing1',
      ),
    ).toEqual({
      xmlid: 'gamification_sale_crm.line_crm_marketing1',
      challenge: 'gamification_sale_crm.challenge_crm_marketing',
      definition: 'gamification_sale_crm.definition_crm_nbr_new_leads',
      targetGoal: 7,
      sequence: 1,
    });
  });

  test('line_crm_marketing2', () => {
    expect(
      CRM_CHALLENGE_LINES.find(
        (line) => line.xmlid === 'gamification_sale_crm.line_crm_marketing2',
      ),
    ).toEqual({
      xmlid: 'gamification_sale_crm.line_crm_marketing2',
      challenge: 'gamification_sale_crm.challenge_crm_marketing',
      definition: 'gamification_sale_crm.definition_crm_lead_delay_open',
      targetGoal: 15,
      sequence: 2,
    });
  });

  test('line_crm_marketing3', () => {
    expect(
      CRM_CHALLENGE_LINES.find(
        (line) => line.xmlid === 'gamification_sale_crm.line_crm_marketing3',
      ),
    ).toEqual({
      xmlid: 'gamification_sale_crm.line_crm_marketing3',
      challenge: 'gamification_sale_crm.challenge_crm_marketing',
      definition: 'gamification_sale_crm.definition_crm_nbr_new_opportunities',
      targetGoal: 5,
      sequence: 3,
    });
  });

  test('the marketing lines come back in sequence order', () => {
    const lines = getChallengeLines('gamification_sale_crm.challenge_crm_marketing');
    expect(lines.map((line) => line.sequence)).toEqual([1, 2, 3]);
    expect(lines.map((line) => line.definition)).toEqual([
      'gamification_sale_crm.definition_crm_nbr_new_leads',
      'gamification_sale_crm.definition_crm_lead_delay_open',
      'gamification_sale_crm.definition_crm_nbr_new_opportunities',
    ]);
  });

  test('the sale challenge has one line', () => {
    expect(getChallengeLines('gamification_sale_crm.challenge_crm_sale')).toHaveLength(1);
  });

  test('an unknown challenge has no lines', () => {
    expect(getChallengeLines('gamification_sale_crm.missing')).toEqual([]);
  });
});

describe('buildChallengeUserDomain', () => {
  test('filters all_group_ids on the resolved salesman group id', () => {
    const domain = buildChallengeUserDomain(42);
    expect(domain).toEqual([['all_group_ids', 'in', [42]]]);
    expect(matchesDomain(domain, { all_group_ids: [42] })).toBe(true);
    expect(matchesDomain(domain, { all_group_ids: [7] })).toBe(false);
    expect(matchesDomain(domain, { all_group_ids: [] })).toBe(false);
  });
});

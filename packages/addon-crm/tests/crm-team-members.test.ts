import { describe, expect, test } from 'bun:test';

import {
  checkAssignmentDomain,
  checkTeamCompanyMembers,
  computeAliasCreationValues,
  computeAliasNameOnModeChange,
  computeMemberCompanyIds,
  computeMemberIds,
} from '../index';

// Odoo 20 sources: odoo-old/addons/crm/models/crm_team.py and
// odoo-old/addons/sales_team/models/crm_team.py (crm.team inherits it).
// onchange alias: crm_team.py:101-104, assignment_domain check: :106-114,
// alias creation: :171-181.
// sales_team: company members check: :127-138, member_ids: :145-149,
// member_company_ids: :196-201.

describe('computeMemberIds (_compute_member_ids, sales_team crm_team.py:145-149)', () => {
  test('active memberships contribute their users once', () => {
    // :110-113 crm_team_member_ids context active_test=True.
    expect(
      computeMemberIds([
        { userId: 5n, active: true },
        { userId: 3n, active: true },
        { userId: 5n, active: true },
        { userId: 9n, active: false },
      ]),
    ).toEqual([5n, 3n]);
  });

  test('no memberships is an empty list', () => {
    expect(computeMemberIds([])).toEqual([]);
  });
});

describe('computeMemberCompanyIds (_compute_member_company_ids, sales_team crm_team.py:196-201)', () => {
  test('the team company limits the available companies', () => {
    expect(computeMemberCompanyIds({ companyId: 7n, allCompanyIds: [1n, 7n, 9n] })).toEqual([7n]);
  });

  test('a team without company offers every company', () => {
    expect(computeMemberCompanyIds({ companyId: null, allCompanyIds: [1n, 7n, 9n] })).toEqual([
      1n,
      7n,
      9n,
    ]);
  });
});

describe('checkTeamCompanyMembers (_constrains_company_members, sales_team crm_team.py:127-138)', () => {
  test('a member whose user belongs to the team company is allowed', () => {
    expect(
      checkTeamCompanyMembers({ companyId: 2n, members: [{ userId: 1n, userCompanyIds: [2n] }] }),
    ).toBeNull();
  });

  test('a multi-company user including the team company is allowed', () => {
    expect(
      checkTeamCompanyMembers({
        companyId: 2n,
        members: [{ userId: 1n, userCompanyIds: [1n, 2n] }],
      }),
    ).toBeNull();
  });

  test('a member outside the team company is rejected', () => {
    // :131 team.company_id not in m.user_id.company_ids.
    expect(
      checkTeamCompanyMembers({ companyId: 2n, members: [{ userId: 1n, userCompanyIds: [1n] }] }),
    ).toBe('The team members are not allowed in the company of the sales team.');
  });

  test('a user without company is rejected by a team with a company', () => {
    expect(
      checkTeamCompanyMembers({ companyId: 2n, members: [{ userId: 1n, userCompanyIds: [] }] }),
    ).not.toBeNull();
  });

  test('a team without company is not checked', () => {
    // :129 self.filtered('company_id').
    expect(
      checkTeamCompanyMembers({ companyId: null, members: [{ userId: 1n, userCompanyIds: [] }] }),
    ).toBeNull();
  });
});

describe('checkAssignmentDomain (_constrains_assignment_domain, crm_team.py:106-114)', () => {
  test('a searchable non-empty domain is accepted', () => {
    expect(
      checkAssignmentDomain({
        teamName: 'Sales',
        parseFailed: false,
        domain: [['probability', '>=', 10]],
        searchFailed: false,
      }),
    ).toBeNull();
  });

  test('a literal_eval failure is rejected', () => {
    // :113-114 raise ValidationError.
    expect(checkAssignmentDomain({ teamName: 'Sales', parseFailed: true })).toBe(
      'Assignment domain for team Sales is incorrectly formatted',
    );
  });

  test('an empty domain is never searched', () => {
    // :111 if domain: an empty list is false in Python.
    expect(
      checkAssignmentDomain({
        teamName: 'Sales',
        parseFailed: false,
        domain: [],
        searchFailed: true,
      }),
    ).toBeNull();
  });

  test('a search failure on a non-empty domain is rejected', () => {
    expect(
      checkAssignmentDomain({
        teamName: 'Sales',
        parseFailed: false,
        domain: [['probability', '>=', 10]],
        searchFailed: true,
      }),
    ).toBe('Assignment domain for team Sales is incorrectly formatted');
  });
});

describe('computeAliasNameOnModeChange (_onchange_use_leads_opportunities, crm_team.py:101-104)', () => {
  test('both modes off clears the alias name', () => {
    expect(
      computeAliasNameOnModeChange({
        useLeads: false,
        useOpportunities: false,
        aliasName: 'sales',
      }),
    ).toBe(false);
  });

  test('one mode on keeps the alias name', () => {
    expect(
      computeAliasNameOnModeChange({ useLeads: true, useOpportunities: false, aliasName: 'sales' }),
    ).toBe('sales');
  });
});

describe('computeAliasCreationValues (_alias_get_creation_values, crm_team.py:171-181)', () => {
  test('an existing team with both modes off clears the alias', () => {
    // :175-176 alias_name = False; :179 type; :180 team_id.
    expect(
      computeAliasCreationValues({
        id: 7n,
        useLeads: false,
        useOpportunities: false,
        aliasName: 'sales',
        aliasDefaults: {},
        hasGroupUseLead: true,
      }),
    ).toEqual({
      aliasName: false,
      aliasDefaults: { type: 'opportunity', team_id: 7n },
    });
  });

  test('leads mode with the group sets the lead type', () => {
    // :179 'lead' if has_group_use_lead and use_leads else 'opportunity'.
    expect(
      computeAliasCreationValues({
        id: 7n,
        useLeads: true,
        useOpportunities: true,
        aliasName: 'sales',
        aliasDefaults: {},
        hasGroupUseLead: true,
      }).aliasDefaults,
    ).toEqual({ type: 'lead', team_id: 7n });
  });

  test('leads mode without the group stays an opportunity', () => {
    expect(
      computeAliasCreationValues({
        id: 7n,
        useLeads: true,
        useOpportunities: true,
        aliasName: 'sales',
        aliasDefaults: {},
        hasGroupUseLead: false,
      }).aliasDefaults.type,
    ).toBe('opportunity');
  });

  test('existing defaults are preserved and overridden', () => {
    const defaults = { source_id: 3, type: 'old' };
    const result = computeAliasCreationValues({
      id: 7n,
      useLeads: false,
      useOpportunities: true,
      aliasName: 'sales',
      aliasDefaults: defaults,
      hasGroupUseLead: false,
    });
    expect(result.aliasDefaults).toEqual({ source_id: 3, type: 'opportunity', team_id: 7n });
    // The port does not mutate the input dictionary.
    expect(defaults).toEqual({ source_id: 3, type: 'old' });
  });

  test('a new team keeps the alias values', () => {
    // :174 if self.id: nothing happens on a new record.
    const defaults = { source_id: 3 };
    expect(
      computeAliasCreationValues({
        id: null,
        useLeads: false,
        useOpportunities: false,
        aliasName: 'sales',
        aliasDefaults: defaults,
        hasGroupUseLead: true,
      }),
    ).toEqual({ aliasName: 'sales', aliasDefaults: defaults });
  });
});

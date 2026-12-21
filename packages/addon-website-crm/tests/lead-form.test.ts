// Ports the crm.lead website form filter. The public-form lead type case
// follows test_website_crm.py:test_public_form_lead_type_without_default_team.
import { describe, expect, test } from 'bun:test';

import { filterWebsiteFormInputValues, type WebsiteFormInputFilterInput } from '../index';

const base: WebsiteFormInputFilterInput = {
  values: {},
  defaultMediumId: false,
  websiteMediumId: 7n,
  websiteDefaultTeamId: false,
  websiteDefaultUserId: false,
  teamUseLeads: false,
  useLeadGroupEnabled: false,
};

describe('crm.lead.website_form_input_filter (crm_lead.py:47-64)', () => {
  test('a partner_id key drops email_from and phone, even when falsy', () => {
    const result = filterWebsiteFormInputValues({
      ...base,
      values: { partner_id: false, email_from: 'john@smith.com', phone: '+32456001122', name: 'Q' },
    });
    expect(result.values).not.toHaveProperty('email_from');
    expect(result.values).not.toHaveProperty('phone');
    expect(result.values.name).toBe('Q');
  });

  test('without partner_id email_from and phone are kept', () => {
    const result = filterWebsiteFormInputValues({
      ...base,
      values: { email_from: 'john@smith.com', phone: '+32456001122' },
    });
    expect(result.values.email_from).toBe('john@smith.com');
    expect(result.values.phone).toBe('+32456001122');
  });

  test('medium_id: existing value, then lead default, then the website medium', () => {
    const existing = filterWebsiteFormInputValues({
      ...base,
      values: { medium_id: 3n },
      defaultMediumId: 4n,
    });
    expect(existing.values.medium_id).toBe(3n);
    const fallback = filterWebsiteFormInputValues({ ...base, defaultMediumId: 4n });
    expect(fallback.values.medium_id).toBe(4n);
    expect(filterWebsiteFormInputValues(base).values.medium_id).toBe(7n);
  });

  test('a zero medium_id is falsy like Python and falls through', () => {
    const result = filterWebsiteFormInputValues({
      ...base,
      values: { medium_id: 0 },
      defaultMediumId: 4n,
    });
    expect(result.values.medium_id).toBe(4n);
  });

  test('team_id and user_id fall back to the website defaults', () => {
    const result = filterWebsiteFormInputValues({
      ...base,
      websiteDefaultTeamId: 11n,
      websiteDefaultUserId: 12n,
    });
    expect(result.values.team_id).toBe(11n);
    expect(result.values.user_id).toBe(12n);
  });

  test('an existing team_id and user_id win over the website defaults', () => {
    const result = filterWebsiteFormInputValues({
      ...base,
      values: { team_id: 1n, user_id: 2n },
      websiteDefaultTeamId: 11n,
      websiteDefaultUserId: 12n,
    });
    expect(result.values.team_id).toBe(1n);
    expect(result.values.user_id).toBe(2n);
  });

  test('with a team the lead type follows crm.team.use_leads', () => {
    expect(
      filterWebsiteFormInputValues({ ...base, values: { team_id: 1n }, teamUseLeads: true }).type,
    ).toBe('lead');
    expect(
      filterWebsiteFormInputValues({ ...base, values: { team_id: 1n }, teamUseLeads: false }).type,
    ).toBe('opportunity');
  });

  test('without a team the lead type follows the Leads feature group', () => {
    // test_public_form_lead_type_without_default_team: the (public) user's
    // groups must not decide, only the feature group.
    expect(filterWebsiteFormInputValues({ ...base, useLeadGroupEnabled: true }).type).toBe('lead');
    expect(filterWebsiteFormInputValues({ ...base, useLeadGroupEnabled: false }).type).toBe(
      'opportunity',
    );
    expect(filterWebsiteFormInputValues(base).values.type).toBe('opportunity');
  });

  test('the input values are not mutated', () => {
    const values = { medium_id: 0, partner_id: 2n, email_from: 'x@y.z' };
    filterWebsiteFormInputValues({ ...base, values, websiteDefaultTeamId: 5n });
    expect(values).toEqual({ medium_id: 0, partner_id: 2n, email_from: 'x@y.z' });
  });
});

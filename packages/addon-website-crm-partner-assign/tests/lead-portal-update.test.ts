// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
// Odoo cases: addons/website_crm_partner_assign/tests/test_partner_assign.py
// test_lead_creation, test_lead_update and test_portal_mixin_url.
import { describe, expect, test } from 'bun:test';

import {
  canCreatePortalOpportunity,
  computeLeadAccessAction,
  computeLeadPortalUpdate,
  computeMailMessageOperations,
  computePortalOpportunityValues,
  PORTAL_CONTACT_DETAIL_FIELDS,
  validatePortalContactDetails,
} from '../index';

describe('update_lead_portal (:252-284)', () => {
  const input = {
    expectedRevenue: 9999,
    probability: 0,
    priority: '2',
    dateDeadline: '',
    activityTypeId: 2n,
    activitySummary: 'Call',
    activityDateDeadline: '2026-01-01',
  };

  test('zero probability and an empty deadline become false', () => {
    expect(computeLeadPortalUpdate(input, null).leadValues).toEqual({
      expectedRevenue: 9999,
      probability: false,
      priority: '2',
      dateDeadline: false,
    });
  });

  test('an activity deadline writes the existing activity', () => {
    expect(computeLeadPortalUpdate(input, 7n).activity).toEqual({
      action: 'write',
      activityId: 7n,
      values: { activityTypeId: 2n, summary: 'Call', dateDeadline: '2026-01-01' },
    });
  });

  test('without an activity it creates one', () => {
    expect(computeLeadPortalUpdate(input, null).activity).toEqual({
      action: 'create',
      values: { activityTypeId: 2n, summary: 'Call', dateDeadline: '2026-01-01' },
    });
  });

  test('no activity deadline changes no activity', () => {
    expect(
      computeLeadPortalUpdate({ ...input, activityDateDeadline: null }, 7n).activity,
    ).toBeNull();
  });
});

describe('update_contact_details_from_portal (:286-292)', () => {
  test("the allowed list is Odoo's", () => {
    expect([...PORTAL_CONTACT_DETAIL_FIELDS]).toEqual([
      'partner_name',
      'phone',
      'email_from',
      'street',
      'street2',
      'city',
      'zip',
      'state_id',
      'country_id',
    ]);
  });

  test('allowed values pass and rejected keys are listed in order', () => {
    expect(validatePortalContactDetails({ phone: '1', city: 'X' })).toBeNull();
    expect(validatePortalContactDetails({ partner_id: 1n, phone: '1', user_id: 2n })).toBe(
      'Not allowed to update the following field(s): partner_id, user_id.',
    );
  });
});

describe('create_opp_portal (:300-326)', () => {
  test('a grade on the partner or the commercial partner is required', () => {
    expect(canCreatePortalOpportunity({ partnerGradeId: 1n, commercialPartnerGradeId: null })).toBe(
      true,
    );
    expect(canCreatePortalOpportunity({ partnerGradeId: null, commercialPartnerGradeId: 1n })).toBe(
      true,
    );
    expect(
      canCreatePortalOpportunity({ partnerGradeId: null, commercialPartnerGradeId: null }),
    ).toBe(false);
  });

  test('all three fields are required (test_lead_creation)', () => {
    expect(
      computePortalOpportunityValues(
        { contactName: '', title: 'T', description: 'D' },
        { commercialPartnerId: 3n, ownTagId: null },
      ),
    ).toEqual({ errors: 'All fields are required!' });
  });

  test('the values assign the commercial partner and the own tag', () => {
    expect(
      computePortalOpportunityValues(
        { contactName: 'Renaud', title: "L'ours bleu", description: 'A good joke' },
        { commercialPartnerId: 3n, ownTagId: 8n },
      ),
    ).toEqual({
      values: {
        contactName: 'Renaud',
        name: "L'ours bleu",
        description: 'A good joke',
        priority: '2',
        partnerAssignedId: 3n,
        tagIds: [[4, 8n, false]],
      },
    });
  });
});

describe('computeLeadAccessAction (_get_access_action :332-355)', () => {
  const base = {
    accessUid: null,
    canRead: true,
    accessUserCanRead: true,
    isShareUser: false,
    forceWebsite: false,
    leadId: 12n,
  };

  test('a share user gets the portal URL (test_portal_mixin_url)', () => {
    expect(computeLeadAccessAction({ ...base, isShareUser: true })).toEqual({
      type: 'ir.actions.act_url',
      url: '/my/opportunity/12',
    });
  });

  test('a forced website gets the portal URL too', () => {
    expect(computeLeadAccessAction({ ...base, forceWebsite: true })?.url).toBe(
      '/my/opportunity/12',
    );
  });

  test('an internal user without force falls back to the parent action', () => {
    expect(computeLeadAccessAction(base)).toBeNull();
  });

  test('an unreadable record falls back', () => {
    expect(computeLeadAccessAction({ ...base, isShareUser: true, canRead: false })).toBeNull();
  });

  test('an access uid is checked as its user after the current one', () => {
    const withUid = { ...base, accessUid: 5n, isShareUser: true };
    expect(computeLeadAccessAction(withUid)?.url).toBe('/my/opportunity/12');
    expect(computeLeadAccessAction({ ...withUid, accessUserCanRead: false })).toBeNull();
  });
});

describe('computeMailMessageOperations (_mail_get_operation... :357-367)', () => {
  test('create prepends the assigned-partner read operation', () => {
    expect(
      computeMailMessageOperations({
        messageOperation: 'create',
        commercialPartnerId: 4n,
        parentOperations: [{ operation: 'write' }],
      }),
    ).toEqual([
      {
        domain: { field: 'partner_assigned_id', operator: 'child_of', value: 4n },
        operation: 'read',
      },
      { operation: 'write' },
    ]);
  });

  test('other operations are returned as a copy', () => {
    const parent = [{ operation: 'write' }];
    const result = computeMailMessageOperations({
      messageOperation: 'write',
      commercialPartnerId: 4n,
      parentOperations: parent,
    });
    expect(result).toEqual([{ operation: 'write' }]);
    expect(result[0]).not.toBe(parent[0]);
  });
});

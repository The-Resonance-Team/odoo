// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
// Odoo cases: addons/website_crm_partner_assign/tests/test_partner_assign.py
// test_partner_lead_accept, test_partner_lead_decline, test_partner_lead_decline_spam,
// test_lead_access_right, test_lead_creation, test_lead_update, test_portal_mixin_url.
import { describe, expect, test } from 'bun:test';

import {
  buildPartnerInterestedMessage,
  checkPortalWriteAccess,
  collectPortalWriteMany2oneChecks,
  computePartnerDecline,
  decidePartnerContactUpdate,
  PORTAL_WRITE_ACCESS_ERROR,
} from '../index';

describe('checkPortalWriteAccess (_assert_portal_write_access :37-42)', () => {
  test('non-portal users and superusers pass', () => {
    expect(
      checkPortalWriteAccess({
        isPortalUser: false,
        isSuperuser: false,
        leadIds: [1n],
        allowedLeadIds: [],
      }),
    ).toBeNull();
    expect(
      checkPortalWriteAccess({
        isPortalUser: true,
        isSuperuser: true,
        leadIds: [1n],
        allowedLeadIds: [],
      }),
    ).toBeNull();
  });

  test('a portal user passes only when every lead is allowed', () => {
    expect(
      checkPortalWriteAccess({
        isPortalUser: true,
        isSuperuser: false,
        leadIds: [1n, 2n],
        allowedLeadIds: [1n, 2n, 3n],
      }),
    ).toBeNull();
  });

  test('one foreign lead raises the AccessError message (test_lead_access_right)', () => {
    expect(
      checkPortalWriteAccess({
        isPortalUser: true,
        isSuperuser: false,
        leadIds: [1n, 4n],
        allowedLeadIds: [1n, 2n],
      }),
    ).toBe(PORTAL_WRITE_ACCESS_ERROR);
  });
});

describe('decidePartnerContactUpdate (:44-54)', () => {
  test('the context flag forces false', () => {
    expect(decidePartnerContactUpdate({ leadNoPartnerUpdate: true, parentValue: true })).toBe(
      false,
    );
  });

  test('otherwise the parent decision is kept', () => {
    expect(decidePartnerContactUpdate({ leadNoPartnerUpdate: false, parentValue: true })).toBe(
      true,
    );
    expect(decidePartnerContactUpdate({ leadNoPartnerUpdate: false, parentValue: false })).toBe(
      false,
    );
  });
});

describe('collectPortalWriteMany2oneChecks (write :56-62)', () => {
  test('nothing is checked for non-portal users', () => {
    expect(
      collectPortalWriteMany2oneChecks({
        isPortalUser: false,
        isSuperuser: false,
        values: [
          { fieldName: 'partner_id', fieldType: 'many2one', comodelName: 'res.partner', value: 1n },
        ],
      }),
    ).toEqual([]);
  });

  test('only many2one values with a comodel are browsed', () => {
    expect(
      collectPortalWriteMany2oneChecks({
        isPortalUser: true,
        isSuperuser: false,
        values: [
          { fieldName: 'partner_id', fieldType: 'many2one', comodelName: 'res.partner', value: 4n },
          { fieldName: 'name', fieldType: 'char', comodelName: null, value: null },
          { fieldName: 'stage_id', fieldType: 'many2one', comodelName: 'crm.stage', value: null },
        ],
      }),
    ).toEqual([
      { model: 'res.partner', id: 4n },
      { model: 'crm.stage', id: null },
    ]);
  });
});

describe('partner messages (:219-250)', () => {
  test('the interested message has one or two paragraphs (test_partner_lead_accept)', () => {
    expect(buildPartnerInterestedMessage(null)).toBe('<p>I am interested by this lead.</p>');
    expect(buildPartnerInterestedMessage('Oh yeah!')).toBe(
      '<p>I am interested by this lead.</p><p>Oh yeah!</p>',
    );
  });

  test('the comment is escaped like markupsafe', () => {
    expect(buildPartnerInterestedMessage('<b>&</b>')).toBe(
      '<p>I am interested by this lead.</p><p>&lt;b&gt;&amp;&lt;/b&gt;</p>',
    );
  });

  test('a decline clears the assigned partner and appends the declined partners (test_partner_lead_decline)', () => {
    const result = computePartnerDecline({
      comment: 'No thanks',
      contacted: true,
      spam: false,
      declinedPartnerIds: [5n, 6n],
      spamTagId: 9n,
      currentTagIds: [],
    });
    expect(result.message).toBe(
      '<p>I am not interested by this lead. I contacted the lead.</p><p>No thanks</p>',
    );
    expect(result.values).toEqual({
      partnerAssignedId: false,
      partnerDeclinedIds: [
        [4, 5n, 0],
        [4, 6n, 0],
      ],
    });
  });

  test('a not-contacted decline says so', () => {
    expect(
      computePartnerDecline({
        comment: null,
        contacted: false,
        spam: false,
        declinedPartnerIds: [],
        spamTagId: null,
        currentTagIds: [],
      }).message,
    ).toBe('<p>I am not interested by this lead. I have not contacted the lead.</p>');
  });

  test('spam adds the tag only when it exists and is missing (test_partner_lead_decline_spam)', () => {
    const base = {
      comment: null,
      contacted: true,
      spam: true,
      declinedPartnerIds: [],
      spamTagId: 9n,
      currentTagIds: [],
    };
    expect(computePartnerDecline(base).values.tagIds).toEqual([[4, 9n, false]]);
    expect(computePartnerDecline({ ...base, currentTagIds: [9n] }).values.tagIds).toBeUndefined();
    expect(computePartnerDecline({ ...base, spamTagId: null }).values.tagIds).toBeUndefined();
  });
});

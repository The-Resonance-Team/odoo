// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/wizard/
// crm_forward_to_partner.py action_forward and the assignation onchanges.
import { describe, expect, test } from 'bun:test';

import {
  applyLeadOnchange,
  applyPartnerAssignedOnchange,
  collectMissingPartnerEmails,
  computeForwardWriteValues,
  computePartnerInPortal,
  groupAssignationLinesByPartner,
  type ForwardPartner,
} from '../index';

function partner(overrides: Partial<ForwardPartner> & { id: bigint }): ForwardPartner {
  return {
    name: `Partner ${overrides.id}`,
    email: null,
    countryName: null,
    city: null,
    userId: null,
    ...overrides,
  };
}

describe('collectMissingPartnerEmails (action_forward :67-75)', () => {
  test('automatic forwarding requires an email for every assigned partner', () => {
    const result = collectMissingPartnerEmails({
      forwardType: 'assigned',
      lines: [
        { partnerAssignedId: 1n, partnerName: 'Agrolait', partnerEmail: null },
        { partnerAssignedId: 2n, partnerName: 'Think Big', partnerEmail: null },
        { partnerAssignedId: 2n, partnerName: 'Think Big', partnerEmail: null },
        { partnerAssignedId: null, partnerName: null, partnerEmail: null },
      ],
      selectedPartner: null,
    });
    expect(result.missingNames).toEqual(['Agrolait', 'Think Big']);
    expect(result.error).toBe('Set an email address for the partner(s): Agrolait, Think Big');
  });

  test('automatic forwarding passes when every assigned partner has an email', () => {
    expect(
      collectMissingPartnerEmails({
        forwardType: 'assigned',
        lines: [{ partnerAssignedId: 1n, partnerName: 'Agrolait', partnerEmail: 'a@example.com' }],
        selectedPartner: null,
      }),
    ).toEqual({ missingNames: [], error: null });
  });

  test('single forwarding checks the selected partner', () => {
    expect(
      collectMissingPartnerEmails({
        forwardType: 'single',
        lines: [],
        selectedPartner: { name: 'Agrolait', email: null },
      }).error,
    ).toBe('Set an email address for the partner Agrolait');
    expect(
      collectMissingPartnerEmails({
        forwardType: 'single',
        lines: [],
        selectedPartner: { name: 'Agrolait', email: 'a@example.com' },
      }).error,
    ).toBeNull();
  });
});

describe('groupAssignationLinesByPartner (action_forward :77-89)', () => {
  const lines = [
    { partnerAssignedId: 1n, leadLink: 'l1', leadId: 11n },
    { partnerAssignedId: 1n, leadLink: 'l2', leadId: 12n },
    { partnerAssignedId: 2n, leadLink: 'l3', leadId: 13n },
    { partnerAssignedId: null, leadLink: 'l4', leadId: 14n },
  ];

  test('the automatic mode groups by each line partner', () => {
    expect(
      groupAssignationLinesByPartner({ forwardType: 'assigned', selectedPartnerId: null, lines }),
    ).toEqual([
      {
        partnerId: 1n,
        leads: [
          { leadLink: 'l1', leadId: 11n },
          { leadLink: 'l2', leadId: 12n },
        ],
      },
      { partnerId: 2n, leads: [{ leadLink: 'l3', leadId: 13n }] },
    ]);
  });

  test('the single mode groups everything under the selected partner', () => {
    expect(
      groupAssignationLinesByPartner({ forwardType: 'single', selectedPartnerId: 9n, lines }),
    ).toEqual([
      {
        partnerId: 9n,
        leads: [
          { leadLink: 'l1', leadId: 11n },
          { leadLink: 'l2', leadId: 12n },
          { leadLink: 'l3', leadId: 13n },
          { leadLink: 'l4', leadId: 14n },
        ],
      },
    ]);
  });

  test('single without a selected partner falls back to the line partner', () => {
    expect(
      groupAssignationLinesByPartner({ forwardType: 'single', selectedPartnerId: null, lines }).map(
        (group) => group.partnerId,
      ),
    ).toEqual([1n, 2n]);
  });
});

describe('in_portal and write values (:91-110)', () => {
  test('the last contact with users wins, child contacts are preferred', () => {
    expect(
      computePartnerInPortal({
        childContacts: [
          { userIds: [1n], firstUserGroupIds: [10n] },
          { userIds: [2n], firstUserGroupIds: [] },
        ],
        partnerContacts: [{ userIds: [3n], firstUserGroupIds: [10n] }],
        portalGroupId: 10n,
      }),
    ).toBe(false);
    expect(
      computePartnerInPortal({
        childContacts: [],
        partnerContacts: [
          { userIds: [], firstUserGroupIds: [] },
          { userIds: [3n], firstUserGroupIds: [10n] },
        ],
        portalGroupId: 10n,
      }),
    ).toBe(true);
  });

  test('no portal group means not in portal', () => {
    expect(
      computePartnerInPortal({
        childContacts: [{ userIds: [1n], firstUserGroupIds: [10n] }],
        partnerContacts: [],
        portalGroupId: null,
      }),
    ).toBe(false);
  });

  test('the write values carry the partner and its user', () => {
    const partnerById = new Map([[5n, partner({ id: 5n, userId: 7n })]]);
    expect(computeForwardWriteValues({ partnerId: 5n, leads: [] }, partnerById)).toEqual({
      partnerAssignedId: 5n,
      userId: 7n,
    });
    expect(computeForwardWriteValues({ partnerId: 6n, leads: [] }, partnerById)).toEqual({
      partnerAssignedId: 6n,
      userId: null,
    });
  });
});

describe('onchanges (:142-166)', () => {
  test('the lead location is country then city, or false without a lead', () => {
    expect(applyLeadOnchange({ lead: null, leadLocation: 'old' }).leadLocation).toBeNull();
    expect(
      applyLeadOnchange({
        lead: { countryName: 'Belgium', city: 'Wavre' },
        leadLocation: null,
      }).leadLocation,
    ).toBe('Belgium, Wavre');
    expect(
      applyLeadOnchange({ lead: { countryName: null, city: 'Wavre' }, leadLocation: null })
        .leadLocation,
    ).toBe('Wavre');
  });

  test('the partner onchange sets the partner location', () => {
    expect(
      applyPartnerAssignedOnchange({
        partner: { countryName: 'Belgium', city: 'Wavre' },
        leadLocation: 'Kept',
        partnerLocation: null,
      }),
    ).toEqual({ leadLocation: 'Kept', partnerLocation: 'Belgium, Wavre' });
  });

  test("Odoo's no-partner branch resets lead_location, ported as is", () => {
    expect(
      applyPartnerAssignedOnchange({
        partner: null,
        leadLocation: 'Old lead',
        partnerLocation: 'Old partner',
      }),
    ).toEqual({ leadLocation: null, partnerLocation: 'Old partner' });
  });
});

import { describe, expect, it } from 'bun:test';

import {
  MAILING_CONTACT_FORM_METADATA,
  MAILING_CONTACT_MODEL,
  MAILING_LISTS_NOT_FOUND_ERROR,
  WEBSITE_FORM_MAILING_CONTACT_WHITELIST,
  cannotSubscribeToPrivateListsError,
  commandSetIds,
  guardMailingContactWebsiteForm,
  isCommandSet,
  parseWebsiteFormListIds,
  planAuthenticatedMailingContactInsert,
  privateMailingLists,
  shouldReuseAuthenticatedMailingContact,
} from '../lib/website-form';

describe('parseWebsiteFormListIds', () => {
  it('rejects missing list ids like the Odoo website form controller', () => {
    expect(parseWebsiteFormListIds(undefined)).toEqual({
      ok: false,
      error: MAILING_LISTS_NOT_FOUND_ERROR,
    });
    expect(parseWebsiteFormListIds('')).toEqual({
      ok: false,
      error: MAILING_LISTS_NOT_FOUND_ERROR,
    });
    expect(parseWebsiteFormListIds(' , , ')).toEqual({
      ok: false,
      error: MAILING_LISTS_NOT_FOUND_ERROR,
    });
  });

  it('parses comma-separated ids', () => {
    expect(parseWebsiteFormListIds('1, 2,3')).toEqual({ ok: true, listIds: [1, 2, 3] });
  });
});

describe('guardMailingContactWebsiteForm', () => {
  it('ignores other models', () => {
    expect(
      guardMailingContactWebsiteForm({
        modelName: 'res.partner',
        rawListIds: undefined,
        selectedLists: [],
      }),
    ).toEqual({ ok: true });
  });

  it('rejects private mailing lists by name', () => {
    expect(
      guardMailingContactWebsiteForm({
        modelName: MAILING_CONTACT_MODEL,
        rawListIds: '1,2',
        selectedLists: [
          { id: 1, name: 'Private A', isPublic: false },
          { id: 2, name: 'Public B', isPublic: true },
        ],
      }),
    ).toEqual({ ok: false, error: cannotSubscribeToPrivateListsError(['Private A']) });
  });

  it('allows public mailing lists', () => {
    expect(
      guardMailingContactWebsiteForm({
        modelName: MAILING_CONTACT_MODEL,
        rawListIds: '2',
        selectedLists: [{ id: 2, name: 'Public B', isPublic: true }],
      }),
    ).toEqual({ ok: true });
  });
});

describe('authenticated self-subscribe shortcut', () => {
  it('matches only logged-in mailing.contact submissions with a Command.SET and matching normalized email', () => {
    const base = {
      modelName: MAILING_CONTACT_MODEL,
      isPublicUser: false,
      listIdsCommand: [6, false, [7]] as [6, false, number[]],
      email: 'Me@Example.com',
      emailNormalized: 'me@example.com',
      partnerEmailNormalized: 'me@example.com',
      partnerId: 42,
    };

    expect(shouldReuseAuthenticatedMailingContact(base)).toBe(true);
    expect(shouldReuseAuthenticatedMailingContact({ ...base, isPublicUser: true })).toBe(false);
    expect(shouldReuseAuthenticatedMailingContact({ ...base, modelName: 'res.partner' })).toBe(
      false,
    );
    expect(shouldReuseAuthenticatedMailingContact({ ...base, listIdsCommand: [4, 7, 0] })).toBe(
      false,
    );
    expect(shouldReuseAuthenticatedMailingContact({ ...base, email: null })).toBe(false);
    expect(
      shouldReuseAuthenticatedMailingContact({
        ...base,
        partnerEmailNormalized: 'other@example.com',
      }),
    ).toBe(false);
  });

  it('detects Command.SET and extracts ids', () => {
    expect(isCommandSet([6, false, [1, 2]])).toBe(true);
    expect(isCommandSet([4, 1, 0])).toBe(false);
    expect(commandSetIds([6, false, [1, 2]])).toEqual([1, 2]);
    expect(commandSetIds([4, 1, 0])).toEqual([]);
  });

  it('plans create or reuse/link after _update_subscription_from_email', () => {
    expect(planAuthenticatedMailingContactInsert({ contactId: null, partnerId: 7 })).toEqual({
      kind: 'create_contact',
      valuesPatch: { partner_id: 7 },
    });
    expect(
      planAuthenticatedMailingContactInsert({
        contactId: 11,
        contactPartnerId: null,
        partnerId: 7,
      }),
    ).toEqual({
      kind: 'reuse_contact',
      contactId: 11,
      linkPartnerId: 7,
    });
    expect(
      planAuthenticatedMailingContactInsert({ contactId: 11, contactPartnerId: 99, partnerId: 7 }),
    ).toEqual({
      kind: 'reuse_contact',
      contactId: 11,
      linkPartnerId: null,
    });
  });
});

describe('website form metadata', () => {
  it('exposes the mailing.contact form metadata and whitelist from Odoo data', () => {
    expect(MAILING_CONTACT_FORM_METADATA).toEqual({
      websiteFormKey: 'create_mailing_contact',
      websiteFormAccess: true,
      websiteFormLabel: 'Subscribe to Newsletter',
    });
    expect(WEBSITE_FORM_MAILING_CONTACT_WHITELIST).toEqual([
      'name',
      'first_name',
      'last_name',
      'email',
      'list_ids',
      'country_id',
      'tag_ids',
      'properties',
    ]);
    expect(
      privateMailingLists([
        { id: 1, name: 'A', isPublic: false },
        { id: 2, name: 'B', isPublic: true },
      ]),
    ).toEqual([{ id: 1, name: 'A', isPublic: false }]);
  });
});

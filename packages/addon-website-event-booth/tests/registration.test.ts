import { describe, expect, test } from 'bun:test';

import {
  buildBoothRegistrationSuccess,
  computeBoothPartnerAdditionalValues,
  computeBoothRegistrationError,
  computeDefaultContact,
  prepareBoothRegistrationValues,
  type BoothContactInput,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_booth/controllers/event_booth.py
// (pinned 67611077d3ee). Odoo test: tests/test_event_booth.py:26-41.

const emptyContact: BoothContactInput = { name: null, email: null, phone: null };

describe('_prepare_booth_registration_partner_values additional values (event_booth.py:144-148)', () => {
  test('the contact carries the active language, like the Odoo test', () => {
    // tests/test_event_booth.py:26-41: with context lang fr_FR the created
    // exhibitor partner keeps fr_FR.
    expect(
      computeBoothPartnerAdditionalValues(
        'new.exhibitor.fr@example.com',
        { name: 'Nouveau Exposant', email: 'new.exhibitor.fr@example.com', phone: '+33123456789' },
        'fr_FR',
      ),
    ).toEqual({
      'new.exhibitor.fr@example.com': {
        phone: '+33123456789',
        name: 'Nouveau Exposant',
        lang: 'fr_FR',
      },
    });
  });

  test('no normalized email builds nothing', () => {
    expect(computeBoothPartnerAdditionalValues(null, emptyContact, 'en_US')).toEqual({});
  });

  test('missing posted values stay null', () => {
    expect(computeBoothPartnerAdditionalValues('a@example.com', emptyContact, 'en_US')).toEqual({
      'a@example.com': { phone: null, name: null, lang: 'en_US' },
    });
  });
});

describe('_prepare_booth_registration_partner_values (event_booth.py:138-159)', () => {
  const partner = {
    id: 7n,
    name: 'Partner Name',
    email: 'partner@example.com',
    phone: '+111',
  };

  test('a public user uses the partner found for the normalized email', () => {
    expect(
      prepareBoothRegistrationValues({
        isPublicUser: true,
        contact: { name: 'Posted', email: null, phone: null },
        normalizedEmail: 'posted@example.com',
        foundPartner: partner,
        userPartner: { id: 9n, name: 'User', email: 'user@example.com', phone: null },
      }),
    ).toEqual({
      partnerId: 7n,
      contactName: 'Posted',
      contactEmail: 'partner@example.com',
      contactPhone: '+111',
    });
  });

  test('a public user without a normalized email ignores the found partner', () => {
    expect(
      prepareBoothRegistrationValues({
        isPublicUser: true,
        contact: { name: 'Posted', email: 'posted@example.com', phone: null },
        normalizedEmail: null,
        foundPartner: partner,
        userPartner: null,
      }),
    ).toEqual({
      partnerId: null,
      contactName: 'Posted',
      contactEmail: 'posted@example.com',
      contactPhone: null,
    });
  });

  test('a logged user uses their own partner', () => {
    expect(
      prepareBoothRegistrationValues({
        isPublicUser: false,
        contact: emptyContact,
        normalizedEmail: null,
        foundPartner: partner,
        userPartner: { id: 9n, name: 'User', email: 'user@example.com', phone: '+222' },
      }),
    ).toEqual({
      partnerId: 9n,
      contactName: 'User',
      contactEmail: 'user@example.com',
      contactPhone: '+222',
    });
  });

  test('no partner leaves the empty contact values null', () => {
    expect(
      prepareBoothRegistrationValues({
        isPublicUser: true,
        contact: emptyContact,
        normalizedEmail: null,
        foundPartner: null,
        userPartner: null,
      }),
    ).toEqual({
      partnerId: null,
      contactName: null,
      contactEmail: null,
      contactPhone: null,
    });
  });
});

describe('_prepare_booth_contact_form_values default contact (event_booth.py:52-67)', () => {
  test('a logged user gets the partner name, email and phone', () => {
    expect(
      computeDefaultContact({
        isPublicUser: false,
        userPartner: { name: 'Alice', email: 'alice@example.com', phone: '+1' },
        visitor: null,
      }),
    ).toEqual({ name: 'Alice', email: 'alice@example.com', phone: '+1' });
  });

  test('a public visitor with an email gets name, email and mobile', () => {
    const contact = computeDefaultContact({
      isPublicUser: true,
      userPartner: null,
      visitor: { name: 'Visitor', email: 'visitor@example.com', mobile: '+3' },
    });
    expect(contact).toEqual({ name: 'Visitor', email: 'visitor@example.com', mobile: '+3' });
    expect('phone' in contact).toBe(false);
  });

  test('a public visitor without an email gets nothing', () => {
    expect(
      computeDefaultContact({
        isPublicUser: true,
        userPartner: null,
        visitor: { name: 'Visitor', email: null, mobile: '+3' },
      }),
    ).toEqual({});
    expect(computeDefaultContact({ isPublicUser: true, userPartner: null, visitor: null })).toEqual(
      {},
    );
  });
});

describe('_check_booth_registration_values (event_booth.py:103-118)', () => {
  const valid = {
    boothCount: 1,
    boothCategoryExists: true,
    isPublicUser: true,
    normalizedEmail: 'a@example.com',
    existingPartnerFound: false,
  };

  test('a valid registration has no error', () => {
    expect(computeBoothRegistrationError(valid)).toBeNull();
  });

  test('no requested booth is the first error', () => {
    expect(
      computeBoothRegistrationError({
        ...valid,
        boothCount: 0,
        boothCategoryExists: false,
        existingPartnerFound: true,
      }),
    ).toBe('boothError');
  });

  test('a given but missing category is an error', () => {
    expect(
      computeBoothRegistrationError({
        ...valid,
        boothCategoryExists: false,
        existingPartnerFound: true,
      }),
    ).toBe('boothCategoryError');
  });

  test('no category given skips the category check', () => {
    expect(computeBoothRegistrationError({ ...valid, boothCategoryExists: null })).toBeNull();
  });

  test('a public user with a normalized email of an existing partner is refused', () => {
    expect(computeBoothRegistrationError({ ...valid, existingPartnerFound: true })).toBe(
      'existingPartnerError',
    );
  });

  test('the existing-partner check needs the public user and a normalized email', () => {
    expect(
      computeBoothRegistrationError({
        ...valid,
        isPublicUser: false,
        existingPartnerFound: true,
      }),
    ).toBeNull();
    expect(
      computeBoothRegistrationError({
        ...valid,
        normalizedEmail: null,
        existingPartnerFound: true,
      }),
    ).toBeNull();
  });
});

describe('_prepare_booth_registration_success_values (event_booth.py:161-170)', () => {
  test('the success payload carries the event name and the contact', () => {
    expect(
      buildBoothRegistrationSuccess('Test Booth Event', {
        partnerId: 7n,
        contactName: 'Nouveau Exposant',
        contactEmail: 'new.exhibitor.fr@example.com',
        contactPhone: '+33123456789',
      }),
    ).toEqual({
      success: true,
      event_name: 'Test Booth Event',
      contact: {
        name: 'Nouveau Exposant',
        email: 'new.exhibitor.fr@example.com',
        phone: '+33123456789',
      },
    });
  });
});

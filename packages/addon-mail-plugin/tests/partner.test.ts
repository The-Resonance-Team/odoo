import { describe, expect, test } from 'bun:test';

import {
  BAD_EMAIL_ERROR,
  MISSING_PARTNER_OR_EMAIL_ERROR,
  NOTIFICATION_ADDRESS_ERROR,
  computePartnerPayload,
  planPartnerCreate,
  planPartnerGet,
} from '@odoo/addon-mail-plugin';
import type { PartnerPayloadOptions, PartnerRecord } from '@odoo/addon-mail-plugin';

// Odoo 20 source: addons/mail_plugin/controllers/mail_plugin.py.
// res_partner_get :22-46, res_partner_create :49-56,
// _search_or_create_partner :58-72, _get_partner_values :190-213,
// _get_contact_data :215-223.

const options: PartnerPayloadOptions = {
  parseContactFromEmail: (email) => {
    if (!email || !email.includes('@')) {
      return { name: email ?? '', emailNormalized: '' };
    }
    const [local] = email.split('@');
    return {
      name: local.charAt(0).toUpperCase() + local.slice(1),
      emailNormalized: email.toLowerCase(),
    };
  },
};

const partner: PartnerRecord = {
  id: 12,
  name: 'Azure Interior',
  email: 'contact@azure.example',
  phone: '+1 555 0100',
  isCompany: true,
  parentName: 'Parent Co',
  canWrite: true,
};

function getInput(overrides: Record<string, unknown> = {}) {
  return {
    normalizeEmail: (email: string) => (email.includes('@') ? email.toLowerCase() : null),
    findPartnerById: () => partner,
    findAliases: () => [],
    findPartnerByEmail: () => partner,
    canCreatePartner: true,
    payloadOptions: options,
    ...overrides,
  };
}

describe('computePartnerPayload (_get_partner_values, mail_plugin.py:190-213)', () => {
  test('an empty partner gives an empty object', () => {
    expect(computePartnerPayload(null, options)).toEqual({});
  });

  test('maps the five record fields plus parent_name and access', () => {
    expect(computePartnerPayload(partner, options)).toEqual({
      id: 12,
      name: 'Azure Interior',
      email: 'contact@azure.example',
      phone: '+1 555 0100',
      is_company: true,
      parent_name: 'Parent Co',
      can_write_on_partner: true,
    });
  });

  test('the image is only present when avatar_128 is truthy', () => {
    expect(
      computePartnerPayload({ ...partner, avatarDataUri: 'data:image/png;base64,AA==' }, options),
    ).toHaveProperty('image', 'data:image/png;base64,AA==');
    expect(computePartnerPayload({ ...partner, avatarDataUri: '' }, options)).not.toHaveProperty(
      'image',
    );
    expect(computePartnerPayload({ ...partner, avatarDataUri: null }, options)).not.toHaveProperty(
      'image',
    );
  });

  test('a failed write check yields can_write_on_partner false', () => {
    expect(
      computePartnerPayload({ ...partner, canWrite: false }, options).can_write_on_partner,
    ).toBe(false);
    expect(
      computePartnerPayload({ ...partner, canWrite: null }, options).can_write_on_partner,
    ).toBe(false);
  });

  test('Odoo False defaults become false, null and an empty name', () => {
    const payload = computePartnerPayload(
      { id: 1, name: null, email: null, phone: null, isCompany: null, parentName: null },
      options,
    );
    expect(payload).toEqual({
      id: 1,
      name: '',
      email: null,
      phone: null,
      is_company: false,
      parent_name: null,
      can_write_on_partner: false,
    });
  });

  test('a missing name falls back to the parsed contact name, then the normalized email', () => {
    expect(
      computePartnerPayload({ id: 1, name: '', email: 'john@example.com' }, options).name,
    ).toBe('John');
    expect(computePartnerPayload({ id: 1, name: null, email: 'bad-address' }, options).name).toBe(
      'bad-address',
    );
  });

  test('an existing name never calls the parser', () => {
    let called = false;
    computePartnerPayload(partner, {
      parseContactFromEmail: () => {
        called = true;
        return { name: 'x', emailNormalized: 'x' };
      },
    });
    expect(called).toBe(false);
  });
});

describe('planPartnerGet (res_partner_get, mail_plugin.py:22-46)', () => {
  test('neither partner_id nor email is an error with only the error key', () => {
    expect(planPartnerGet(getInput())).toEqual({ error: MISSING_PARTNER_OR_EMAIL_ERROR });
    expect(planPartnerGet(getInput({ partnerId: 0, email: '' }))).toEqual({
      error: MISSING_PARTNER_OR_EMAIL_ERROR,
    });
  });

  test('a partner_id returns the contact data, even when the partner is gone', () => {
    expect(planPartnerGet(getInput({ partnerId: 12 }))).toEqual({
      partner: expect.objectContaining({ id: 12 }),
      can_create_partner: true,
    });
    expect(planPartnerGet(getInput({ partnerId: 12, findPartnerById: () => null }))).toEqual({
      partner: {},
      can_create_partner: true,
    });
  });

  test('an invalid email returns Bad Email with an empty partner', () => {
    expect(planPartnerGet(getInput({ email: 'not-an-email' }))).toEqual({
      error: BAD_EMAIL_ERROR,
      partner: {},
    });
  });

  test('a notification address is refused before partner matching', () => {
    let matched = false;
    expect(
      planPartnerGet(
        getInput({
          email: 'NOTIFICATION@Example.com',
          findAliases: (emails: readonly string[]) =>
            emails.filter((email) => email === 'notification@example.com'),
          findPartnerByEmail: () => {
            matched = true;
            return partner;
          },
        }),
      ),
    ).toEqual({ partner: {}, error: NOTIFICATION_ADDRESS_ERROR });
    expect(matched).toBe(false);
  });

  test('the raw email, not the normalized one, is used for partner matching', () => {
    let searched = '';
    const result = planPartnerGet(
      getInput({
        email: 'John.Doe@Example.COM',
        findPartnerByEmail: (email: string) => {
          searched = email;
          return null;
        },
      }),
    );
    expect(searched).toBe('John.Doe@Example.COM');
    expect(result).toEqual({ partner: {}, can_create_partner: true });
  });
});

describe('planPartnerCreate (_search_or_create_partner, mail_plugin.py:58-72)', () => {
  test('an invalid email is a bad request and skips matching', () => {
    let matched = false;
    expect(
      planPartnerCreate({
        email: 'nope',
        name: 'Test',
        normalizeEmail: () => null,
        findPartnersByEmail: () => {
          matched = true;
          return [];
        },
        findAliases: () => [],
      }),
    ).toEqual({ kind: 'bad-request', reason: 'invalid-email' });
    expect(matched).toBe(false);
  });

  test('the first truthy matched partner wins', () => {
    expect(
      planPartnerCreate({
        email: 'test@example.com',
        name: 'Test',
        normalizeEmail: (email) => email,
        findPartnersByEmail: () => [null, partner, { ...partner, id: 99 }],
        findAliases: () => [],
      }),
    ).toEqual({ kind: 'existing', partner });
  });

  test('a notification address is a bad request when no partner matched', () => {
    expect(
      planPartnerCreate({
        email: 'notification@example.com',
        name: 'Test',
        normalizeEmail: (email) => email,
        findPartnersByEmail: () => [],
        findAliases: (emails) => emails,
      }),
    ).toEqual({ kind: 'bad-request', reason: 'notification-address' });
  });

  test('otherwise the create values keep the raw email and the given name', () => {
    expect(
      planPartnerCreate({
        email: 'Other@Example.COM',
        name: 'Test partner',
        normalizeEmail: (email) => email.toLowerCase(),
        findPartnersByEmail: () => [],
        findAliases: () => [],
      }),
    ).toEqual({ kind: 'create', values: { name: 'Test partner', email: 'Other@Example.COM' } });
  });
});

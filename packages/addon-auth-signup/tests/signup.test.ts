import { describe, expect, test } from 'bun:test';

import {
  checkSignupCreateUser,
  checkTemplateUserValues,
  prepareSignupValues,
  type SignupPartner,
} from '../index';

// Source: odoo-old/addons/auth_signup/models/res_users.py:44-138 and
// models/res_partner.py:93-163 (Odoo 20 @ 67611077d3ee).

function partner(overrides: Partial<SignupPartner> = {}): SignupPartner {
  return {
    id: 7,
    name: 'Marc Demo',
    countryId: null,
    zip: null,
    city: null,
    lang: null,
    tz: null,
    companyId: null,
    userIds: [],
    firstUserLogin: '',
    ...overrides,
  };
}

describe('prepareSignupValues (res_users.py:44-95)', () => {
  test('without a token the email falls back to the login', () => {
    const values = { login: 'marc@example.com', password: 'pw' };
    const result = prepareSignupValues(values, { token: null });
    expect(result).toEqual({
      kind: 'new-user',
      values: { login: 'marc@example.com', password: 'pw', email: 'marc@example.com' },
      login: 'marc@example.com',
      password: 'pw',
      invalidateSignupToken: false,
    });
  });

  test('an existing email is kept', () => {
    const result = prepareSignupValues(
      { login: 'marc', email: 'marc@example.com' },
      { token: null },
    );
    expect(result.values.email).toBe('marc@example.com');
  });

  test('a token for a partner without user creates with the partner name and id', () => {
    const result = prepareSignupValues(
      { login: 'marc@example.com', password: 'pw' },
      { token: 'tok', partner: partner() },
    );
    expect(result).toEqual({
      kind: 'new-user',
      values: {
        login: 'marc@example.com',
        password: 'pw',
        name: 'Marc Demo',
        partner_id: 7,
        email: 'marc@example.com',
      },
      login: 'marc@example.com',
      password: 'pw',
      invalidateSignupToken: true,
    });
  });

  test('geolocation values of the partner are not overwritten', () => {
    const result = prepareSignupValues(
      { login: 'marc', city: 'Brussels', country_id: 21, zip: '1000', lang: 'fr_BE' },
      {
        token: 'tok',
        partner: partner({ city: 'Namur', countryId: 21, zip: '5000', lang: 'en_US' }),
      },
    );
    expect(result.values).not.toHaveProperty('city');
    expect(result.values).not.toHaveProperty('country_id');
    expect(result.values).not.toHaveProperty('lang');
    expect(result.values.zip).toBe('1000');
  });

  test('without country, zip or city only the language is dropped', () => {
    const result = prepareSignupValues(
      { city: 'Brussels', country_id: 21, lang: 'fr_BE' },
      { token: 'tok', partner: partner({ lang: 'en_US' }) },
    );
    expect(result.values.city).toBe('Brussels');
    expect(result.values.country_id).toBe(21);
    expect(result.values).not.toHaveProperty('lang');
  });

  test('an existing user keeps its login, name and timezone', () => {
    const result = prepareSignupValues(
      { login: 'typed', name: 'Typed', tz: 'Europe/Paris', password: 'new' },
      {
        token: 'tok',
        partner: partner({ userIds: [11], firstUserLogin: 'marc', tz: 'Europe/Brussels' }),
      },
    );
    expect(result).toEqual({
      kind: 'existing-user',
      values: { password: 'new' },
      login: 'marc',
      password: 'new',
      invalidateSignupToken: true,
    });
  });

  test('an existing user without timezone keeps the submitted one', () => {
    const result = prepareSignupValues(
      { tz: 'Europe/Paris' },
      { token: 'tok', partner: partner({ userIds: [11], firstUserLogin: 'marc' }) },
    );
    expect(result.values.tz).toBe('Europe/Paris');
  });

  test('a partner company becomes the user company', () => {
    const result = prepareSignupValues(
      { login: 'marc' },
      { token: 'tok', partner: partner({ companyId: 2 }) },
    );
    expect(result.values.company_id).toBe(2);
    expect(result.values.company_ids).toEqual([[6, 0, [2]]]);
  });

  test('the input values are not mutated', () => {
    const values = { login: 'marc', city: 'Brussels' };
    prepareSignupValues(values, { token: 'tok', partner: partner({ city: 'Namur' }) });
    expect(values).toEqual({ login: 'marc', city: 'Brussels' });
  });

  test('a token needs its resolved partner', () => {
    expect(() => prepareSignupValues({}, { token: 'tok' })).toThrow(
      'prepareSignupValues: a token needs its partner',
    );
  });
});

describe('checkSignupCreateUser (res_users.py:101-111)', () => {
  test('uninvited signup needs the b2c scope', () => {
    expect(
      checkSignupCreateUser({ values: {}, invitationScope: 'b2b', emailAlreadyRegistered: false }),
    ).toEqual({ kind: 'signup-error', message: 'Signup is not allowed for uninvited users' });
    expect(
      checkSignupCreateUser({ values: {}, invitationScope: 'b2c', emailAlreadyRegistered: false }),
    ).toBeNull();
  });

  test('a partner id bypasses the scope check', () => {
    expect(
      checkSignupCreateUser({
        values: { partner_id: 3 },
        invitationScope: 'b2b',
        emailAlreadyRegistered: false,
      }),
    ).toBeNull();
  });

  test('an email already registered is a user error', () => {
    expect(
      checkSignupCreateUser({
        values: { email: 'marc@example.com' },
        invitationScope: 'b2c',
        emailAlreadyRegistered: true,
      }),
    ).toEqual({
      kind: 'user-error',
      message: 'Another user is already registered using this email address.',
    });
  });

  test('the scope error wins over the email error', () => {
    expect(
      checkSignupCreateUser({
        values: { email: 'marc@example.com' },
        invitationScope: 'b2b',
        emailAlreadyRegistered: true,
      }),
    ).toEqual({ kind: 'signup-error', message: 'Signup is not allowed for uninvited users' });
  });

  test('no email skips the duplicate check', () => {
    expect(
      checkSignupCreateUser({
        values: { login: 'marc' },
        invitationScope: 'b2c',
        emailAlreadyRegistered: true,
      }),
    ).toBeNull();
  });
});

describe('checkTemplateUserValues (res_users.py:120-138)', () => {
  test('the template user must exist', () => {
    expect(checkTemplateUserValues({ templateUserExists: false, values: {} })).toBe(
      'Signup: invalid template user',
    );
  });

  test('a login is required', () => {
    expect(checkTemplateUserValues({ templateUserExists: true, values: {} })).toBe(
      'Signup: no login given for new user',
    );
  });

  test('a name or a partner is required', () => {
    expect(checkTemplateUserValues({ templateUserExists: true, values: { login: 'x' } })).toBe(
      'Signup: no name or partner given for new user',
    );
    expect(
      checkTemplateUserValues({ templateUserExists: true, values: { login: 'x', name: 'X' } }),
    ).toBeNull();
    expect(
      checkTemplateUserValues({ templateUserExists: true, values: { login: 'x', partner_id: 1 } }),
    ).toBeNull();
  });
});

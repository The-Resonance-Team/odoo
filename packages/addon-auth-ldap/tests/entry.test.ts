import { describe, expect, test } from 'bun:test';

import {
  mapLdapAttributes,
  selectLdapEntry,
  SINGLE_EMAIL_RE,
  type LdapSearchResult,
} from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py:124-139, 216-233;
// odoo/tools/mail.py:804.

function result(dn: string, attributes: Record<string, string[]> = {}): LdapSearchResult {
  return [dn, attributes];
}

describe('selectLdapEntry (_get_entry, res_company_ldap.py:133-139)', () => {
  test('no result gives no entry', () => {
    expect(selectLdapEntry([])).toBeNull();
  });

  test('exactly one result gives its dn and attributes', () => {
    expect(selectLdapEntry([result('uid=demo,dc=example', { cn: ['demo'] })])).toEqual({
      dn: 'uid=demo,dc=example',
      attributes: { cn: ['demo'] },
    });
  });

  test('a result without a dn is dropped', () => {
    expect(selectLdapEntry([result('', { cn: ['empty'] })])).toBeNull();
    expect(selectLdapEntry([result('', { cn: ['empty'] }), result('uid=demo,dc=example')])).toEqual(
      { dn: 'uid=demo,dc=example', attributes: {} },
    );
  });

  test('several results are ambiguous and give no entry', () => {
    expect(selectLdapEntry([result('uid=a,dc=example'), result('uid=b,dc=example')])).toBeNull();
    expect(
      selectLdapEntry([result('uid=a,dc=example'), result(''), result('uid=b,dc=example')]),
    ).toBeNull();
  });
});

describe('SINGLE_EMAIL_RE (odoo/tools/mail.py:804)', () => {
  test('accepts a single email address', () => {
    for (const value of ['marc@example.com', 'a.b+c@sub.example.co', 'x_y-z%1@ex-ample.org']) {
      expect(SINGLE_EMAIL_RE.test(value)).toBe(true);
    }
  });

  test('rejects logins that are not one email address', () => {
    for (const value of [
      'marc',
      'marc@example',
      'a@b.c',
      'marc@example.com extra',
      '@example.com',
    ]) {
      expect(SINGLE_EMAIL_RE.test(value)).toBe(false);
    }
  });
});

describe('mapLdapAttributes (_map_ldap_attributes, res_company_ldap.py:216-233)', () => {
  test('name, login and company, without email for a non-email login', () => {
    expect(mapLdapAttributes({ login: 'demo', companyId: 3, commonName: 'Demo User' })).toEqual({
      name: 'Demo User',
      login: 'demo',
      company_id: 3,
    });
  });

  test('an email login doubles as the email', () => {
    expect(
      mapLdapAttributes({ login: 'demo@example.com', companyId: 1, commonName: 'Demo' }),
    ).toEqual({
      name: 'Demo',
      login: 'demo@example.com',
      company_id: 1,
      email: 'demo@example.com',
    });
  });

  test('no email key is added for a plain login', () => {
    const values = mapLdapAttributes({ login: 'demo', companyId: 1, commonName: 'Demo' });
    expect(values).not.toHaveProperty('email');
  });
});

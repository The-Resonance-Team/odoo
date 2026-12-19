import { describe, expect, test } from 'bun:test';

import {
  LDAP_CONFIG_DEFAULTS,
  LDAP_CONFIG_ORDER,
  LDAP_CONFIG_READ_FIELDS,
  LDAP_IDENTITY_CHECK_ENTRY,
  LDAP_IDENTITY_CHECK_LAST,
  LDAP_IDENTITY_CHECK_TIMEOUT,
  ldapConfigSearch,
  ldapConfigSearchDomain,
} from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py:15-17, 43-103.

describe('res.company.ldap configuration', () => {
  test('field defaults are the Odoo ones', () => {
    expect(LDAP_CONFIG_DEFAULTS).toEqual({
      sequence: 10,
      ldapServer: '127.0.0.1',
      ldapServerPort: 389,
      createUser: true,
    });
  });

  test('_get_ldap_dicts reads the eleven fields in Odoo order', () => {
    expect(LDAP_CONFIG_READ_FIELDS).toEqual([
      'id',
      'company',
      'ldap_server',
      'ldap_server_port',
      'ldap_binddn',
      'ldap_password',
      'ldap_filter',
      'ldap_base',
      'user',
      'create_user',
      'ldap_tls',
    ]);
  });

  test('the search only keeps records with a server address', () => {
    expect(ldapConfigSearchDomain()).toEqual([['ldap_server', '!=', false]]);
    expect(ldapConfigSearch()).toEqual({
      domain: [['ldap_server', '!=', false]],
      fields: LDAP_CONFIG_READ_FIELDS,
      order: 'sequence',
    });
    expect(LDAP_CONFIG_ORDER).toBe('sequence');
  });

  test('each call returns a fresh domain', () => {
    expect(ldapConfigSearchDomain()).not.toBe(ldapConfigSearchDomain());
  });

  test('identity check session keys and the ten minute timeout', () => {
    expect(LDAP_IDENTITY_CHECK_LAST).toBe('identity-check-last-ldap');
    expect(LDAP_IDENTITY_CHECK_ENTRY).toBe('identity-check-ldap-entry');
    expect(LDAP_IDENTITY_CHECK_TIMEOUT).toBe(600);
  });
});

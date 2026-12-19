import { describe, expect, test } from 'bun:test';

import {
  buildLdapUri,
  LDAP_SEARCH_TIMEOUT_SECONDS,
  ldapConnectionOptions,
  ldapQueryBindCredentials,
  odooBool,
  resolveLdapQueryResults,
  shouldDisableReferrals,
} from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py:105-122, 179-214;
// odoo/tools/misc.py:439-467; odoo/addons/base/models/ir_config_parameter.py:100-105, 132-161.

describe('buildLdapUri (_connect, res_company_ldap.py:114)', () => {
  test('uses the plain ldap scheme with the integer port', () => {
    expect(buildLdapUri('ldap.example.com', 389)).toBe('ldap://ldap.example.com:389');
    expect(buildLdapUri('127.0.0.1', 636)).toBe('ldap://127.0.0.1:636');
  });

  test('defaults to the field defaults', () => {
    expect(buildLdapUri()).toBe('ldap://127.0.0.1:389');
  });
});

describe('odooBool (str2bool + get_bool)', () => {
  test('unset, empty and unrecognized values fall back to the default', () => {
    expect(odooBool(null, true)).toBe(true);
    expect(odooBool(undefined, false)).toBe(false);
    expect(odooBool('', true)).toBe(true);
    expect(odooBool('maybe', true)).toBe(true);
    expect(odooBool('maybe', false)).toBe(false);
  });

  test('the recognized true and false words are case-insensitive', () => {
    for (const value of ['y', 'yes', '1', 'true', 't', 'on', 'TRUE', 'Yes']) {
      expect(odooBool(value, false)).toBe(true);
    }
    for (const value of ['n', 'no', '0', 'false', 'f', 'off', 'FALSE', 'No']) {
      expect(odooBool(value, true)).toBe(false);
    }
  });
});

describe('shouldDisableReferrals (_connect, res_company_ldap.py:117-119)', () => {
  test('referrals are disabled by default', () => {
    expect(shouldDisableReferrals(null)).toBe(true);
    expect(shouldDisableReferrals(undefined)).toBe(true);
  });

  test('a false parameter value keeps referrals enabled', () => {
    expect(shouldDisableReferrals('0')).toBe(false);
    expect(shouldDisableReferrals('false')).toBe(false);
  });

  test('a true or invalid value disables referrals', () => {
    expect(shouldDisableReferrals('1')).toBe(true);
    expect(shouldDisableReferrals('garbage')).toBe(true);
  });
});

describe('ldapConnectionOptions (_connect, res_company_ldap.py:114-122)', () => {
  test('plain connection with referrals off', () => {
    expect(
      ldapConnectionOptions({
        ldapServer: '127.0.0.1',
        ldapServerPort: 389,
        ldapTls: false,
        disableChaseRefParam: null,
      }),
    ).toEqual({
      uri: 'ldap://127.0.0.1:389',
      disableReferrals: true,
      startTls: false,
    });
  });

  test('TLS and enabled referrals', () => {
    expect(
      ldapConnectionOptions({
        ldapServer: 'ldap.example.com',
        ldapServerPort: 636,
        ldapTls: true,
        disableChaseRefParam: '0',
      }),
    ).toEqual({
      uri: 'ldap://ldap.example.com:636',
      disableReferrals: false,
      startTls: true,
    });
  });
});

describe('ldapQueryBindCredentials (_query, res_company_ldap.py:205-207)', () => {
  test('unset values become the empty string for anonymous binds', () => {
    expect(ldapQueryBindCredentials({ bindDn: false, password: false })).toEqual({
      bindDn: '',
      password: '',
    });
    expect(ldapQueryBindCredentials({ bindDn: null, password: undefined })).toEqual({
      bindDn: '',
      password: '',
    });
  });

  test('configured values are kept', () => {
    expect(ldapQueryBindCredentials({ bindDn: 'cn=admin,dc=example', password: 'secret' })).toEqual(
      {
        bindDn: 'cn=admin,dc=example',
        password: 'secret',
      },
    );
  });
});

describe('resolveLdapQueryResults (_query, res_company_ldap.py:202-214)', () => {
  const results = [['dn', { cn: ['x'] }]] as const;

  test('results are kept without an error', () => {
    expect(resolveLdapQueryResults(results)).toBe(results);
    expect(resolveLdapQueryResults(results, null)).toBe(results);
  });

  test('an LDAP error leaves the initial empty result list', () => {
    expect(resolveLdapQueryResults(results, 'invalid-credentials')).toEqual([]);
    expect(resolveLdapQueryResults(results, 'ldap-error')).toEqual([]);
  });

  test('the search timeout is 60 seconds', () => {
    expect(LDAP_SEARCH_TIMEOUT_SECONDS).toBe(60);
  });
});

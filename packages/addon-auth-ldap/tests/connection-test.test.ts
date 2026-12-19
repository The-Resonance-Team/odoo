import { describe, expect, test } from 'bun:test';

import { ldapConnectionTestNotification, type LdapConnectionRef } from '../index';

// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py:293-377.

const ref: LdapConnectionRef = {
  server: '127.0.0.1',
  port: 389,
  bindDn: 'cn=admin,dc=example,dc=org',
};

function action(params: { type: 'success' | 'danger'; title: string; message: string }) {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: { ...params, sticky: false },
  };
}

describe('ldapConnectionTestNotification (res_company_ldap.py:310-377)', () => {
  test('success shows the server and port', () => {
    expect(ldapConnectionTestNotification(ref, { kind: 'success' })).toEqual(
      action({
        type: 'success',
        title: 'Connection Test Successful!',
        message: 'Successfully connected to LDAP server at 127.0.0.1:389',
      }),
    );
  });

  test('an unreachable server', () => {
    expect(ldapConnectionTestNotification(ref, { kind: 'server-down' })).toEqual(
      action({
        type: 'danger',
        title: 'Connection Test Failed!',
        message: 'Cannot contact LDAP server at 127.0.0.1:389',
      }),
    );
  });

  test('invalid credentials show the bind DN', () => {
    expect(ldapConnectionTestNotification(ref, { kind: 'invalid-credentials' })).toEqual(
      action({
        type: 'danger',
        title: 'Connection Test Failed!',
        message: 'Invalid credentials for bind DN cn=admin,dc=example,dc=org',
      }),
    );
  });

  test('an unset bind DN is interpolated like Python False or None', () => {
    expect(
      ldapConnectionTestNotification({ ...ref, bindDn: false }, { kind: 'invalid-credentials' })
        .params.message,
    ).toBe('Invalid credentials for bind DN False');
    expect(
      ldapConnectionTestNotification({ ...ref, bindDn: null }, { kind: 'invalid-credentials' })
        .params.message,
    ).toBe('Invalid credentials for bind DN None');
  });

  test('a timeout', () => {
    expect(ldapConnectionTestNotification(ref, { kind: 'timeout' })).toEqual(
      action({
        type: 'danger',
        title: 'Connection Test Failed!',
        message: 'Connection to LDAP server at 127.0.0.1:389 timed out',
      }),
    );
  });

  test('any other LDAP error shows its text', () => {
    expect(
      ldapConnectionTestNotification(ref, { kind: 'ldap-error', error: 'protocol error' }),
    ).toEqual(
      action({
        type: 'danger',
        title: 'Connection Test Failed!',
        message: 'An error occurred: protocol error',
      }),
    );
  });
});

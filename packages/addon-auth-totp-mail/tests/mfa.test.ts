import { describe, expect, test } from 'bun:test';

import {
  AUTH_TOTP_POLICY_SELECTION,
  computeAuthTotpEnforce,
  computeMfaType,
  computeMfaUrl,
  computeRpcApiKeysOnly,
  MFA_TYPE_TOTP_MAIL,
  onchangeAuthTotpEnforce,
  TOTP_MAIL_LOGIN_URL,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp_mail/models/{res_users,
// res_config_settings}.py (pinned 67611077d3ee). The res_users methods override
// auth_totp, so the base result is an input here.
// Evidence from Odoo tests: test_totp_rpc_api_keys_only enables
// all_required and expects password XML-RPC to be refused.

describe('_mfa_type (res_users.py:97-105)', () => {
  test('an earlier MFA method wins', () => {
    expect(computeMfaType({ baseMfaType: 'totp', policy: 'all_required' })).toBe('totp');
    expect(computeMfaType({ baseMfaType: '', policy: 'all_required' })).toBe('');
  });

  test('all_required requires mail TOTP', () => {
    expect(computeMfaType({ policy: 'all_required', isInternal: false })).toBe(MFA_TYPE_TOTP_MAIL);
  });

  test('employee_required requires it for internal users only', () => {
    expect(computeMfaType({ policy: 'employee_required', isInternal: true })).toBe('totp_mail');
    expect(computeMfaType({ policy: 'employee_required', isInternal: false })).toBeNull();
  });

  test('no or another policy requires nothing', () => {
    expect(computeMfaType({ policy: null })).toBeNull();
    expect(computeMfaType({ policy: 'optional', isInternal: true })).toBeNull();
  });
});

describe('_mfa_url (res_users.py:107-111)', () => {
  test('an earlier URL wins', () => {
    expect(computeMfaUrl({ baseUrl: '/web/login/passkey', mfaType: 'totp_mail' })).toBe(
      '/web/login/passkey',
    );
  });

  test('the mail method leads to its login page', () => {
    expect(TOTP_MAIL_LOGIN_URL).toBe('/web/login/totp');
    expect(computeMfaUrl({ mfaType: 'totp_mail' })).toBe('/web/login/totp');
  });

  test('another method has no URL here', () => {
    expect(computeMfaUrl({ mfaType: 'totp' })).toBeNull();
  });
});

describe('_rpc_api_keys_only (res_users.py:113-114)', () => {
  test('the mail method always forces API keys', () => {
    expect(computeRpcApiKeysOnly({ baseValue: false, mfaType: 'totp_mail' })).toBe(true);
  });

  test('keeps the base result otherwise', () => {
    expect(computeRpcApiKeysOnly({ baseValue: true, mfaType: 'totp' })).toBe(true);
    expect(computeRpcApiKeysOnly({ baseValue: false, mfaType: 'totp' })).toBe(false);
  });
});

describe('res.config.settings (res_config_settings.py:8-33)', () => {
  test('the policy selection', () => {
    expect(AUTH_TOTP_POLICY_SELECTION).toEqual([
      ['employee_required', 'Employees only'],
      ['all_required', 'All users'],
    ]);
  });

  test('_onchange_auth_totp_enforce keeps or defaults the policy when enforced', () => {
    expect(onchangeAuthTotpEnforce(true, 'all_required')).toBe('all_required');
    expect(onchangeAuthTotpEnforce(true, null)).toBe('employee_required');
    expect(onchangeAuthTotpEnforce(true, '')).toBe('employee_required');
  });

  test('_onchange_auth_totp_enforce clears the policy when not enforced', () => {
    expect(onchangeAuthTotpEnforce(false, 'all_required')).toBeNull();
  });

  test('get_values: enforce is whether a policy is configured', () => {
    expect(computeAuthTotpEnforce('all_required')).toBe(true);
    expect(computeAuthTotpEnforce('employee_required')).toBe(true);
    expect(computeAuthTotpEnforce(null)).toBe(false);
    expect(computeAuthTotpEnforce('')).toBe(false);
  });
});

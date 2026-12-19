import { describe, expect, test } from 'bun:test';

import {
  canRemoveOAuthAccessToken,
  computeHasOAuthAccessToken,
  REMOVE_OAUTH_ACCESS_TOKEN_ERROR,
  sessionTokenFields,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_oauth/models/res_users.py:32-45,173-174.

describe('computeHasOAuthAccessToken (res_users.py:32-39)', () => {
  test('a privileged user sees the token flag of any record', () => {
    expect(
      computeHasOAuthAccessToken({
        isSuperuser: true,
        hasErpManagerGroup: false,
        isCurrentUser: false,
        accessToken: 'tok',
      }),
    ).toBe(true);
    expect(
      computeHasOAuthAccessToken({
        isSuperuser: false,
        hasErpManagerGroup: true,
        isCurrentUser: false,
        accessToken: 'tok',
      }),
    ).toBe(true);
  });

  test('without privilege only the current user record is visible', () => {
    const base = {
      isSuperuser: false,
      hasErpManagerGroup: false,
      accessToken: 'tok',
    };
    expect(computeHasOAuthAccessToken({ ...base, isCurrentUser: true })).toBe(true);
    expect(computeHasOAuthAccessToken({ ...base, isCurrentUser: false })).toBe(false);
  });

  test('no token is false', () => {
    expect(
      computeHasOAuthAccessToken({
        isSuperuser: true,
        hasErpManagerGroup: false,
        isCurrentUser: true,
        accessToken: null,
      }),
    ).toBe(false);
  });
});

describe('canRemoveOAuthAccessToken (res_users.py:41-45)', () => {
  test('the ERP manager group or the user itself may remove it', () => {
    expect(canRemoveOAuthAccessToken({ hasErpManagerGroup: true, isSelf: false })).toBe(true);
    expect(canRemoveOAuthAccessToken({ hasErpManagerGroup: false, isSelf: true })).toBe(true);
    expect(canRemoveOAuthAccessToken({ hasErpManagerGroup: false, isSelf: false })).toBe(false);
  });

  test('the refusal message is the Odoo source string', () => {
    expect(REMOVE_OAUTH_ACCESS_TOKEN_ERROR).toBe(
      'You do not have permissions to remove the access token',
    );
  });
});

describe('sessionTokenFields (res_users.py:173-174)', () => {
  test('adds the oauth access token to the parent fields', () => {
    expect([...sessionTokenFields(['a', 'b'])]).toEqual(['a', 'b', 'oauth_access_token']);
    expect([...sessionTokenFields(['oauth_access_token'])]).toEqual(['oauth_access_token']);
  });
});

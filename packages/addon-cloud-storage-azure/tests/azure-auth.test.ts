import { describe, expect, test } from 'bun:test';

import {
  buildUserDelegationKeyRequests,
  classifyAccessTokenResponse,
  classifyUserDelegationKeyResponse,
  parseUserDelegationKeyXml,
  planDelegationKeyCacheUpdate,
} from '../index';
import { DUMMY_USER_DELEGATION_KEY, DUMMY_USER_DELEGATION_KEY_XML } from './fixtures';

// Odoo 20 source: addons/cloud_storage_azure/utils/cloud_storage_azure_utils.py
// :331-415 get_user_delegation_key; the Odoo tests are
// test_cloud_storage_azure.py test_get_user_delegation_key_*.

const configuration = {
  tenantId: 'tenantid',
  clientId: 'clientid',
  clientSecret: 'secret',
  accountName: 'accountname',
};
const start = new Date('2026-01-01T00:00:00Z');
const expiry = new Date('2026-01-08T00:00:00Z');

describe('buildUserDelegationKeyRequests', () => {
  test('builds the OAuth token request', () => {
    // :355-363
    const requests = buildUserDelegationKeyRequests(configuration, start, expiry);
    expect(requests.token).toEqual({
      method: 'POST',
      url: 'https://login.microsoftonline.com/tenantid/oauth2/v2.0/token',
      form: {
        client_id: 'clientid',
        client_secret: 'secret',
        scope: 'https://accountname.blob.core.windows.net/.default',
        grant_type: 'client_credentials',
      },
    });
  });

  test('builds the user delegation key request', () => {
    // :376-388
    const requests = buildUserDelegationKeyRequests(configuration, start, expiry);
    expect(requests.key).toEqual({
      method: 'POST',
      url: 'https://accountname.blob.core.windows.net/?restype=service&comp=userdelegationkey',
      headers: {
        Authorization: 'Bearer <access token>',
        'x-ms-version': '2023-11-03',
        'Content-Type': 'application/xml',
      },
      body:
        "<?xml version='1.0' encoding='utf-8'?>\n" +
        '    <KeyInfo><Start>2026-01-01T00:00:00Z</Start><Expiry>2026-01-08T00:00:00Z</Expiry></KeyInfo>',
    });
  });
});

describe('classifyAccessTokenResponse', () => {
  test('401 and 403 are a ClientAuthenticationError', () => {
    // :364-366
    expect(classifyAccessTokenResponse({ statusCode: 401, content: 'nope' })).toEqual({
      kind: 'client-authentication-error',
      message: 'Failed to get access token: nope',
    });
    expect(classifyAccessTokenResponse({ statusCode: 403, content: 'nope' }).kind).toBe(
      'client-authentication-error',
    );
  });

  test('another non-200 is a ValidationError', () => {
    // :367-368, the wrong tenant/client test
    expect(classifyAccessTokenResponse({ statusCode: 400, content: 'bad' })).toEqual({
      kind: 'validation-error',
      message: 'Failed to get access token: bad',
    });
  });

  test('200 returns the access token', () => {
    // :369
    expect(
      classifyAccessTokenResponse({ statusCode: 200, content: '{"access_token":"xxx"}' }),
    ).toEqual({ kind: 'ok', value: 'xxx' });
  });
});

describe('classifyUserDelegationKeyResponse', () => {
  test('a connection error blames the account name', () => {
    // :389-391
    expect(
      classifyUserDelegationKeyResponse({ statusCode: 0, content: '', connectionError: true }),
    ).toEqual({
      kind: 'validation-error',
      message: 'Failed to get user delegation key: the account name may be incorrect',
    });
  });

  test('401 and 403 are a ClientAuthenticationError', () => {
    // :392-394
    expect(classifyUserDelegationKeyResponse({ statusCode: 403, content: 'denied' })).toEqual({
      kind: 'client-authentication-error',
      message: 'Failed to get user delegation key: denied',
    });
  });

  test('another non-200 is a ValidationError', () => {
    // :395-396
    expect(classifyUserDelegationKeyResponse({ statusCode: 500, content: 'oops' })).toEqual({
      kind: 'validation-error',
      message: 'Failed to get user delegation key: oops',
    });
  });

  test('200 parses the key XML', () => {
    // :398-410
    expect(
      classifyUserDelegationKeyResponse({
        statusCode: 200,
        content: DUMMY_USER_DELEGATION_KEY_XML,
      }),
    ).toEqual({ kind: 'ok', value: DUMMY_USER_DELEGATION_KEY });
  });
});

describe('parseUserDelegationKeyXml', () => {
  test('reads every field', () => {
    expect(parseUserDelegationKeyXml(DUMMY_USER_DELEGATION_KEY_XML)).toEqual(
      DUMMY_USER_DELEGATION_KEY,
    );
  });

  test('a missing element is None', () => {
    // lxml findtext returns None
    expect(
      parseUserDelegationKeyXml('<UserDelegationKey><SignedOid>a</SignedOid></UserDelegationKey>'),
    ).toEqual({
      signedOid: 'a',
      signedTid: null,
      signedStart: null,
      signedExpiry: null,
      signedService: null,
      signedVersion: null,
      value: null,
    });
  });
});

describe('planDelegationKeyCacheUpdate', () => {
  test('a success caches the key', () => {
    // ir_attachment.py:54
    expect(planDelegationKeyCacheUpdate('success')).toEqual({ cacheKey: true, cacheError: false });
  });

  test('only an authentication error is cached as an error', () => {
    // ir_attachment.py:55-58
    expect(planDelegationKeyCacheUpdate('client-authentication-error')).toEqual({
      cacheKey: false,
      cacheError: true,
    });
    expect(planDelegationKeyCacheUpdate('validation-error')).toEqual({
      cacheKey: false,
      cacheError: false,
    });
  });
});

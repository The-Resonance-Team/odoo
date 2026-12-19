import { describe, expect, test } from 'bun:test';

import {
  USER_DELEGATION_KEY_REFRESH_DAYS,
  USER_DELEGATION_KEY_REUSE_MARGIN_DAYS,
  buildUserDelegationKeyConfig,
  createUserDelegationKey,
  planUserDelegationKeyCache,
  planUserDelegationKeyInvalidation,
} from '../index';

// Odoo 20 source: addons/cloud_storage_azure/models/ir_attachment.py:13-59 and
// addons/cloud_storage_azure/models/res_config_settings.py:100-105.
// Odoo tests: test_cloud_storage_azure.py test_get_user_delegation_key_success,
// test_get_user_delegation_key_wrong_info, test_get_user_delegation_key_wrong_secret.

const now = new Date('2026-01-01T00:00:00Z');
const configuration = {
  container_name: 'container-name',
  account_name: 'accountname',
  tenant_id: 'tenantid',
  client_id: 'clientid',
  client_secret: 'secret',
};
const cachedConfig = {
  account_name: 'accountname',
  tenant_id: 'tenantid',
  client_id: 'clientid',
  client_secret: 'secret',
  sequence: 0,
};
const validKey = createUserDelegationKey({
  signedOid: 'signed_oid',
  signedExpiry: '2026-01-08T00:00:00Z',
  value: 'KEHG9q+1y6XGLHkDNv3pR2DhmbOfxeTf5KAJ5/ssNpU=',
});

describe('constants', () => {
  test('a key lives seven days and is refreshed a day before expiry', () => {
    // ir_attachment.py:41,44
    expect(USER_DELEGATION_KEY_REFRESH_DAYS).toBe(7);
    expect(USER_DELEGATION_KEY_REUSE_MARGIN_DAYS).toBe(1);
  });
});

describe('buildUserDelegationKeyConfig', () => {
  test('drops the container name and appends the sequence', () => {
    // ir_attachment.py:32-35
    expect(buildUserDelegationKeyConfig(configuration, 3)).toEqual({
      account_name: 'accountname',
      tenant_id: 'tenantid',
      client_id: 'clientid',
      client_secret: 'secret',
      sequence: 3,
    });
  });
});

describe('planUserDelegationKeyCache', () => {
  test('nothing cached fetches a key for the next seven days', () => {
    // ir_attachment.py:31,43-44
    expect(planUserDelegationKeyCache({ configuration, sequence: 0, now })).toEqual({
      kind: 'fetch',
      config: cachedConfig,
      keyStartTime: now,
      keyExpiryTime: new Date('2026-01-08T00:00:00Z'),
    });
  });

  test('a cached key far from expiry is reused without a request', () => {
    // ir_attachment.py:36-42; Odoo test asserts the request count stays 2
    expect(
      planUserDelegationKeyCache({
        configuration,
        sequence: 0,
        cachedConfig,
        cachedValue: validKey,
        now,
      }),
    ).toEqual({ kind: 'reuse', key: validKey });
  });

  test('a key closer than one day to expiry is fetched again', () => {
    // :41-42 expiry > now + 1 day
    const expiringSoon = createUserDelegationKey({ signedExpiry: '2026-01-01T12:00:00Z' });
    expect(
      planUserDelegationKeyCache({
        configuration,
        sequence: 0,
        cachedConfig,
        cachedValue: expiringSoon,
        now,
      }).kind,
    ).toBe('fetch');
  });

  test('exactly one day before expiry is not enough', () => {
    // strict >
    const exactlyOneDay = createUserDelegationKey({ signedExpiry: '2026-01-02T00:00:00Z' });
    expect(
      planUserDelegationKeyCache({
        configuration,
        sequence: 0,
        cachedConfig,
        cachedValue: exactlyOneDay,
        now,
      }).kind,
    ).toBe('fetch');
  });

  test('a cached error is raised before any request', () => {
    // :37-38, the wrong secret test caches the 401 response
    const cachedError = { kind: 'error' as const, message: 'Failed to get access token: nope' };
    expect(
      planUserDelegationKeyCache({
        configuration,
        sequence: 0,
        cachedConfig,
        cachedValue: cachedError,
        now,
      }),
    ).toEqual({ kind: 'raise', error: cachedError });
  });

  test('a changed configuration fetches again', () => {
    // :36; the success test changes the account name
    const changed = { ...configuration, account_name: 'newaccountname2' };
    expect(
      planUserDelegationKeyCache({
        configuration: changed,
        sequence: 0,
        cachedConfig,
        cachedValue: validKey,
        now,
      }).kind,
    ).toBe('fetch');
  });

  test('a changed sequence fetches again', () => {
    // res_config_settings.py:100-105 invalidates through the sequence
    expect(
      planUserDelegationKeyCache({
        configuration,
        sequence: 1,
        cachedConfig,
        cachedValue: validKey,
        now,
      }).kind,
    ).toBe('fetch');
  });

  test('the container name is not part of the compared configuration', () => {
    // :33 db_config.pop('container_name')
    const changed = { ...configuration, container_name: 'another-container' };
    expect(
      planUserDelegationKeyCache({
        configuration: changed,
        sequence: 0,
        cachedConfig,
        cachedValue: validKey,
        now,
      }).kind,
    ).toBe('reuse');
  });

  test('an unparsable cached expiry fetches instead of raising', () => {
    // Odoo strptime would raise ValueError; documented as an intentional difference
    const broken = createUserDelegationKey({ signedExpiry: 'tomorrow' });
    expect(
      planUserDelegationKeyCache({
        configuration,
        sequence: 0,
        cachedConfig,
        cachedValue: broken,
        now,
      }).kind,
    ).toBe('fetch');
  });
});

describe('planUserDelegationKeyInvalidation', () => {
  test('the checkbox increments the sequence', () => {
    // res_config_settings.py:102-105
    expect(planUserDelegationKeyInvalidation({ invalidate: true, oldSequence: 4 })).toBe(5);
  });

  test('no checkbox writes nothing', () => {
    expect(planUserDelegationKeyInvalidation({ invalidate: false, oldSequence: 4 })).toBeNull();
  });
});

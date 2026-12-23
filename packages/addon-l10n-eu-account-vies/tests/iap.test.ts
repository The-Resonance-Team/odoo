import { describe, expect, test } from 'bun:test';

import {
  buildViesUpdatePayload,
  buildViesValidityPayload,
  planIapViesCredentials,
  resolveIapViesEndpoint,
  viesCheckStatus,
  viesUpdateStatuses,
  VIES_DUMMY_IDENTIFIER,
  VIES_DUMMY_TOKEN,
  VIES_IAP_PROD_ENDPOINT,
  VIES_IAP_TEST_ENDPOINT,
} from '@odoo/addon-l10n-eu-account-vies';

// Source: l10n_eu_account_vies/models/res_partner.py (Odoo 20 @ 67611077d3ee)
// and the addon tests test_vies_iap.py.

describe('_get_iap_vies_credentials (res_partner.py:60-96)', () => {
  const generate = { generateIdentifier: () => 'new-id', generateToken: () => 'new-token' };

  test('no cron or a test run returns the neutralized dummy pair', () => {
    expect(
      planIapViesCredentials({
        cronExists: false,
        testMode: false,
        identifier: 'id',
        token: 'tok',
        ...generate,
      }),
    ).toEqual({ identifier: VIES_DUMMY_IDENTIFIER, token: VIES_DUMMY_TOKEN, persist: false });
    expect(
      planIapViesCredentials({
        cronExists: true,
        testMode: true,
        identifier: 'id',
        token: 'tok',
        ...generate,
      }),
    ).toEqual({ identifier: VIES_DUMMY_IDENTIFIER, token: VIES_DUMMY_TOKEN, persist: false });
  });

  test('existing credentials are reused', () => {
    expect(
      planIapViesCredentials({
        cronExists: true,
        testMode: false,
        identifier: 'id',
        token: 'tok',
        ...generate,
      }),
    ).toEqual({ identifier: 'id', token: 'tok', persist: false });
  });

  test('missing credentials are generated and persisted', () => {
    expect(
      planIapViesCredentials({
        cronExists: true,
        testMode: false,
        identifier: 'id',
        token: '',
        ...generate,
      }),
    ).toEqual({ identifier: 'new-id', token: 'new-token', persist: true });
  });

  test('the fresh-cursor recheck reuses a concurrently created pair', () => {
    let generated = 0;
    const plan = planIapViesCredentials({
      cronExists: true,
      testMode: false,
      identifier: null,
      token: null,
      reread: () => ({ identifier: 'concurrent-id', token: 'concurrent-token' }),
      generateIdentifier: () => {
        generated += 1;
        return 'new-id';
      },
      generateToken: () => {
        generated += 1;
        return 'new-token';
      },
    });
    expect(plan).toEqual({
      identifier: 'concurrent-id',
      token: 'concurrent-token',
      persist: false,
    });
    expect(generated).toBe(0);
  });
});

describe('_get_iap_vies_endpoint (res_partner.py:98-105)', () => {
  test('demo databases default to the test endpoint, others to production', () => {
    expect(resolveIapViesEndpoint({ demo: true, configuredEndpoint: null })).toBe(
      VIES_IAP_TEST_ENDPOINT,
    );
    expect(resolveIapViesEndpoint({ demo: false, configuredEndpoint: null })).toBe(
      VIES_IAP_PROD_ENDPOINT,
    );
  });

  test('a configured endpoint wins over the demo default', () => {
    expect(resolveIapViesEndpoint({ demo: true, configuredEndpoint: VIES_IAP_PROD_ENDPOINT })).toBe(
      VIES_IAP_PROD_ENDPOINT,
    );
    expect(
      resolveIapViesEndpoint({ demo: false, configuredEndpoint: VIES_IAP_TEST_ENDPOINT }),
    ).toBe(VIES_IAP_TEST_ENDPOINT);
  });

  test('an unknown or empty endpoint is the UserError', () => {
    expect(() =>
      resolveIapViesEndpoint({ demo: false, configuredEndpoint: 'https://example.com' }),
    ).toThrow('Invalid IAP VIES endpoint');
    expect(() => resolveIapViesEndpoint({ demo: false, configuredEndpoint: '' })).toThrow(
      'Invalid IAP VIES endpoint',
    );
  });
});

describe('IAP request values (res_partner.py:112-125 and :153-162)', () => {
  test('the validity payload carries the webhook url made by concatenation', () => {
    expect(
      buildViesValidityPayload({
        vat: 'BE0477472701',
        databaseUuid: 'db-uuid',
        clientIdentifier: 'id',
        clientToken: 'tok',
        baseUrl: 'https://example.odoo.com',
        webhookToken: 'signed-token',
      }),
    ).toEqual({
      vat: 'BE0477472701',
      db_uuid: 'db-uuid',
      client_identifier: 'id',
      client_token: 'tok',
      webhook_url: 'https://example.odoo.com/l10n_eu_account_vies/1/webhook_update_vies',
      webhook_token: 'signed-token',
    });
  });

  test('the update payload carries the database and client pair', () => {
    expect(
      buildViesUpdatePayload({
        databaseUuid: 'db-uuid',
        clientIdentifier: 'id',
        clientToken: 'tok',
      }),
    ).toEqual({ db_uuid: 'db-uuid', client_identifier: 'id', client_token: 'tok' });
  });
});

describe('IAP responses (res_partner.py:126-134 and :150-167)', () => {
  test('a status is returned, a missing or empty one is fault', () => {
    expect(viesCheckStatus({ status: 'valid' })).toBe('valid');
    expect(viesCheckStatus({ status: 'pending' })).toBe('pending');
    expect(viesCheckStatus({})).toBe('fault');
    expect(viesCheckStatus({ status: '' })).toBe('fault');
    expect(viesCheckStatus(null)).toBe('fault');
  });

  test('the update response is the VAT map, empty on failure', () => {
    expect(viesUpdateStatuses({ BE0477472701: 'valid' })).toEqual({ BE0477472701: 'valid' });
    expect(viesUpdateStatuses(null)).toEqual({});
  });
});

import { describe, expect, test } from 'bun:test';

import {
  buildEtaAuthRequest,
  checkEtaCredentials,
  isEtaTokenUsable,
  planEtaAuthResponse,
  posConfigReadExtras,
} from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_config.py:12-109
// (Odoo 20 @ 67611077d3ee).

describe('_l10n_eg_edi_pos_build_auth_request (pos_config.py:41-63)', () => {
  test('the body is client credentials and the headers identify the POS', () => {
    expect(
      buildEtaAuthRequest({
        clientId: 'client-id',
        clientSecret: 'client-secret',
        serialNumber: 'POS-SN-001',
      }),
    ).toEqual({
      body: {
        grant_type: 'client_credentials',
        client_id: 'client-id',
        client_secret: 'client-secret',
      },
      header: {
        posserial: 'POS-SN-001',
        pososversion: 'os',
        posmodelframework: '1',
        presharedkey: 'client-id',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
  });

  test('unset credentials stay unset in the request', () => {
    const request = buildEtaAuthRequest({
      clientId: null,
      clientSecret: undefined,
      serialNumber: null,
    });
    expect(request.body.client_id).toBeNull();
    expect(request.body.client_secret).toBeNull();
    expect(request.header.posserial).toBeNull();
    expect(request.header.presharedkey).toBeNull();
  });
});

describe('_l10n_eg_edi_pos_check_credentials (pos_config.py:96-109)', () => {
  test('every missing credential is reported in field order', () => {
    expect(
      checkEtaCredentials({ clientId: '', clientSecret: null, serialNumber: undefined }),
    ).toEqual([
      'ETA Client ID is missing.',
      'ETA Client Secret is missing.',
      'POS Serial Number is missing.',
    ]);
  });

  test('only the missing ones are reported, and a complete set is empty', () => {
    expect(checkEtaCredentials({ clientId: 'a', clientSecret: '', serialNumber: 's' })).toEqual([
      'ETA Client Secret is missing.',
    ]);
    expect(checkEtaCredentials({ clientId: 'a', clientSecret: 'b', serialNumber: 's' })).toEqual(
      [],
    );
  });
});

describe('_l10n_eg_edi_pos_get_token cache (pos_config.py:27-39)', () => {
  const now = new Date('2026-01-01T12:00:00Z');

  test('a token more than 60 seconds from expiry is reused', () => {
    expect(
      isEtaTokenUsable({
        accessToken: 'cached',
        expiry: new Date(now.getTime() + 61_000),
        now,
      }),
    ).toBe(true);
  });

  test('exactly 60 seconds or less is not reused', () => {
    for (const seconds of [60, 59, 0, -1]) {
      expect(
        isEtaTokenUsable({
          accessToken: 'cached',
          expiry: new Date(now.getTime() + seconds * 1000),
          now,
        }),
      ).toBe(false);
    }
  });

  test('a missing token or expiry is not reused', () => {
    expect(
      isEtaTokenUsable({ accessToken: null, expiry: new Date(now.getTime() + 3_600_000), now }),
    ).toBe(false);
    expect(isEtaTokenUsable({ accessToken: 'cached', expiry: null, now })).toBe(false);
  });
});

describe('_l10n_eg_edi_pos_authenticate response (pos_config.py:65-94)', () => {
  const now = new Date('2026-01-01T12:00:00Z');

  test('a valid response returns the token and now + expires_in', () => {
    expect(planEtaAuthResponse({ access_token: 'token', expires_in: 3600 }, now)).toEqual({
      token: 'token',
      expiry: new Date(now.getTime() + 3_600_000),
      error: null,
    });
  });

  test('expires_in follows Python int(): numeric strings and booleans convert', () => {
    expect(planEtaAuthResponse({ access_token: 't', expires_in: ' 3600 ' }, now)).toEqual({
      token: 't',
      expiry: new Date(now.getTime() + 3_600_000),
      error: null,
    });
    expect(planEtaAuthResponse({ access_token: 't', expires_in: '3_600' }, now).expiry).toEqual(
      new Date(now.getTime() + 3_600_000),
    );
    expect(planEtaAuthResponse({ access_token: 't', expires_in: true }, now)).toEqual({
      token: 't',
      expiry: new Date(now.getTime() + 1000),
      error: null,
    });
    expect(planEtaAuthResponse({ access_token: 't', expires_in: 3600.9 }, now)).toEqual({
      token: 't',
      expiry: new Date(now.getTime() + 3_600_000),
      error: null,
    });
  });

  test('an error entry is returned as-is', () => {
    expect(planEtaAuthResponse({ error: 'invalid_client' }, now)).toEqual({
      token: '',
      expiry: null,
      error: 'invalid_client',
    });
  });

  test('a missing access token or invalid expires_in returns an error', () => {
    expect(planEtaAuthResponse({}, now)).toEqual({
      token: '',
      expiry: null,
      error: 'ETA authentication response is missing the access token.',
    });
    expect(planEtaAuthResponse({ access_token: 't' }, now)).toEqual({
      token: '',
      expiry: null,
      error: 'ETA authentication response is missing a valid expires_in.',
    });
    expect(planEtaAuthResponse({ access_token: 't', expires_in: 'soon' }, now)).toEqual({
      token: '',
      expiry: null,
      error: 'ETA authentication response is missing a valid expires_in.',
    });
  });

  test('an empty error string is falsy and does not fail the response', () => {
    expect(planEtaAuthResponse({ access_token: 't', expires_in: 60, error: '' }, now).token).toBe(
      't',
    );
  });
});

describe('_load_pos_data_read (pos_config.py:21-25)', () => {
  test('only an EG company with a loaded record gets the threshold', () => {
    expect(
      posConfigReadExtras({
        hasRecords: true,
        companyCountryCode: 'EG',
        invoicingThreshold: 150000,
      }),
    ).toEqual({ _l10n_eg_edi_invoicing_threshold: 150000 });
  });

  test('a non-EG company or no record adds nothing', () => {
    expect(
      posConfigReadExtras({
        hasRecords: true,
        companyCountryCode: 'US',
        invoicingThreshold: 150000,
      }),
    ).toEqual({});
    expect(
      posConfigReadExtras({
        hasRecords: false,
        companyCountryCode: 'EG',
        invoicingThreshold: 150000,
      }),
    ).toEqual({});
  });
});

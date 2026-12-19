import { describe, expect, test } from 'bun:test';

import {
  buildProxyAuthPayload,
  computeProxyAuthConfig,
  computeProxyAuthHeaders,
  decodeRefreshToken,
  signRequestWithToken,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_auth.py.
// Expected messages and signatures were produced by the CPython code Odoo runs
// (json.dumps(sort_keys=True), hmac.new(base64.b64decode(token), ...)) with
// Python 3.13.

const publicKey =
  '-----BEGIN PUBLIC KEY-----\nMFwwDQYJKoZIhvcNAQEBBQADSwAwSAJBAK0=\n-----END PUBLIC KEY-----\n';

const bodyA = JSON.stringify({
  jsonrpc: '2.0',
  method: 'call',
  params: {
    dbuuid: '8d6f0c2e-1f4a-4b6d-9c1e-2a3b4c5d6e7f',
    company_id: 7,
    edi_identification: 'VN1234567890',
    public_key: publicKey,
    proxy_type: 'peppol',
  },
  id: '0123456789abcdef0123456789abcdef',
});

const messageA =
  '1700000000|/iap/account_edi/2/create_user|client-1|{}|' +
  '{"id": "0123456789abcdef0123456789abcdef", "jsonrpc": "2.0", "method": "call", "params": {"company_id": 7, "dbuuid": "8d6f0c2e-1f4a-4b6d-9c1e-2a3b4c5d6e7f", "edi_identification": "VN1234567890", "proxy_type": "peppol", "public_key": "-----BEGIN PUBLIC KEY-----\\nMFwwDQYJKoZIhvcNAQEBBQADSwAwSAJBAK0=\\n-----END PUBLIC KEY-----\\n"}}';

describe('computeProxyAuthConfig (account_edi_proxy_auth.py:20-24)', () => {
  test('no user gives false values', () => {
    expect(computeProxyAuthConfig(false)).toEqual({
      idClient: false,
      refreshToken: false,
      hasPrivateKey: false,
    });
    expect(computeProxyAuthConfig(undefined)).toEqual({
      idClient: false,
      refreshToken: false,
      hasPrivateKey: false,
    });
  });

  test('empty fields become false and a key becomes a presence flag', () => {
    expect(computeProxyAuthConfig({ idClient: '', refreshToken: '', privateKey: null })).toEqual({
      idClient: false,
      refreshToken: false,
      hasPrivateKey: false,
    });
    expect(
      computeProxyAuthConfig({
        idClient: 'client',
        refreshToken: 'token',
        privateKey: { id: 3 },
      }),
    ).toEqual({ idClient: 'client', refreshToken: 'token', hasPrivateKey: true });
  });
});

describe('buildProxyAuthPayload (account_edi_proxy_auth.py:26-40)', () => {
  test('a create_user request without query', () => {
    expect(
      buildProxyAuthPayload(
        { pathUrl: '/iap/account_edi/2/create_user', body: bodyA },
        1700000000,
        'client-1',
      ),
    ).toBe(messageA);
  });

  test('raw bytes are decoded like a text body', () => {
    expect(
      buildProxyAuthPayload(
        { pathUrl: '/iap/account_edi/2/create_user', body: new TextEncoder().encode(bodyA) },
        1700000000,
        'client-1',
      ),
    ).toBe(messageA);
  });

  test('query values are decoded, first duplicates win and non-ASCII is escaped', () => {
    const bodyB = JSON.stringify({
      jsonrpc: '2.0',
      method: 'call',
      params: { note: 'Công ty ✓', enabled: true, missing: null, ratio: 1.5, count: 3 },
      id: 'id',
    });
    expect(
      buildProxyAuthPayload(
        { pathUrl: '/x?a=1&b=hello+world&b=second&c=%E2%9C%93&d=100%25', body: bodyB },
        1700000001,
        'client-2',
      ),
    ).toBe(
      '1700000001|/x|client-2|' +
        '{"a": "1", "b": "hello world", "c": "\\u2713", "d": "100%"}|' +
        '{"id": "id", "jsonrpc": "2.0", "method": "call", "params": {"count": 3, "enabled": true, "missing": null, "note": "C\\u00f4ng ty \\u2713", "ratio": 1.5}}',
    );
  });
});

describe('decodeRefreshToken (account_edi_proxy_auth.py:43, CPython base64.b64decode)', () => {
  test('decodes like CPython', () => {
    expect([...decodeRefreshToken('YQ==')]).toEqual([0x61]);
    expect([...decodeRefreshToken('YWJj')]).toEqual([0x61, 0x62, 0x63]);
    // CPython ignores anything after a padded quad.
    expect([...decodeRefreshToken('YQ==YQ==')]).toEqual([0x61]);
    expect([...decodeRefreshToken('YWJj=')]).toEqual([0x61, 0x62, 0x63]);
    expect([...decodeRefreshToken('====')]).toEqual([]);
    // base64.b64decode('demo') is b'u\xe9\xa8'.
    expect([...decodeRefreshToken('demo')]).toEqual([0x75, 0xe9, 0xa8]);
  });

  test('rejects what CPython rejects', () => {
    expect(() => decodeRefreshToken('YQ')).toThrow('Incorrect padding');
    expect(() => decodeRefreshToken('a')).toThrow('cannot be 1 more than a multiple of 4');
    expect(() => decodeRefreshToken('AA=')).toThrow('Incorrect padding');
    expect(() => decodeRefreshToken('ô')).toThrow('ASCII');
  });
});

describe('signRequestWithToken (account_edi_proxy_auth.py:42-45)', () => {
  test('HMAC-SHA256 of the message keyed by the decoded token, in hex', () => {
    expect(signRequestWithToken('c2VjcmV0', 'hello')).toBe(
      '88aab3ede8d3adf94d26ab90d3bafd4a2083070c3bcce9c014ee04a443847c0b',
    );
    expect(signRequestWithToken('demo', messageA)).toBe(
      '3284eed1e2daff546310d47842c50506e86bba499d863faba830686a550e999c',
    );
  });
});

describe('computeProxyAuthHeaders (account_edi_proxy_auth.py:52-74)', () => {
  const request = { pathUrl: '/iap/account_edi/2/create_user', body: bodyA };

  test('nothing without an id_client', () => {
    expect(
      computeProxyAuthHeaders({
        config: { idClient: false, refreshToken: 'token', hasPrivateKey: false },
        request,
        timestamp: 1700000000,
      }),
    ).toEqual({});
  });

  test('HMAC signature when a refresh token exists', () => {
    expect(
      computeProxyAuthHeaders({
        config: { idClient: 'client-1', refreshToken: 'c2VjcmV0', hasPrivateKey: false },
        request,
        timestamp: 1700000000,
      }),
    ).toEqual({
      'odoo-edi-client-id': 'client-1',
      'odoo-edi-timestamp': '1700000000',
      'odoo-edi-signature': signRequestWithToken('c2VjcmV0', messageA),
      'odoo-edi-signature-type': 'hmac',
    });
  });

  test('asymmetric signature with a private key, else HMAC', () => {
    const signed: string[] = [];
    expect(
      computeProxyAuthHeaders({
        config: { idClient: 'client-1', refreshToken: 'c2VjcmV0', hasPrivateKey: true },
        request,
        timestamp: 1700000000,
        authType: 'asymmetric',
        signWithPrivateKey: (message) => {
          signed.push(message);
          return 'private-signature';
        },
      }),
    ).toEqual({
      'odoo-edi-client-id': 'client-1',
      'odoo-edi-timestamp': '1700000000',
      'odoo-edi-signature': 'private-signature',
      'odoo-edi-signature-type': 'asymmetric',
    });
    expect(signed).toEqual([messageA]);

    // Asymmetric asked without a private key falls through to the HMAC token.
    expect(
      computeProxyAuthHeaders({
        config: { idClient: 'client-1', refreshToken: 'c2VjcmV0', hasPrivateKey: false },
        request,
        timestamp: 1700000000,
        authType: 'asymmetric',
      })['odoo-edi-signature-type'],
    ).toBe('hmac');
  });

  test('client and timestamp only without a token or key', () => {
    expect(
      computeProxyAuthHeaders({
        config: { idClient: 'client-1', refreshToken: false, hasPrivateKey: false },
        request,
        timestamp: 1700000000,
      }),
    ).toEqual({ 'odoo-edi-client-id': 'client-1', 'odoo-edi-timestamp': '1700000000' });
  });

  test('asymmetric without a signer is a caller error', () => {
    expect(() =>
      computeProxyAuthHeaders({
        config: { idClient: 'client-1', refreshToken: false, hasPrivateKey: true },
        request,
        timestamp: 1700000000,
        authType: 'asymmetric',
      }),
    ).toThrow('signer');
  });
});

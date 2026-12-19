import { describe, expect, test } from 'bun:test';

import { AccountEdiProxyError, buildProxyRequestPayload, checkProxyRequestMode } from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py:100-109.

describe('buildProxyRequestPayload (account_edi_proxy_user.py:100-105)', () => {
  test('the JSON-RPC 2.0 envelope keeps params and the caller id', () => {
    expect(buildProxyRequestPayload({ company_id: 7 }, 'abc123')).toEqual({
      jsonrpc: '2.0',
      method: 'call',
      params: { company_id: 7 },
      id: 'abc123',
    });
  });

  test('missing or false params become an empty object', () => {
    expect(buildProxyRequestPayload(false, 'id').params).toEqual({});
    expect(buildProxyRequestPayload(undefined, 'id').params).toEqual({});
    expect(buildProxyRequestPayload(null, 'id').params).toEqual({});
  });
});

describe('checkProxyRequestMode (account_edi_proxy_user.py:107-109)', () => {
  test('demo mode is blocked as the last barrier', () => {
    expect(() => checkProxyRequestMode('demo')).toThrow("Can't access the proxy in demo mode");
    try {
      checkProxyRequestMode('demo');
    } catch (error) {
      expect(error).toBeInstanceOf(AccountEdiProxyError);
      expect((error as AccountEdiProxyError).code).toBe('block_demo_mode');
    }
  });

  test('production and test modes pass', () => {
    expect(() => checkProxyRequestMode('prod')).not.toThrow();
    expect(() => checkProxyRequestMode('test')).not.toThrow();
  });
});

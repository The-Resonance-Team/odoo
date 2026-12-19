import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PROXY_TIMEOUT_SECONDS,
  EDI_MODES,
  filterProxyUsers,
  getProxyIdentification,
  getProxyUrls,
  getServerUrl,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py.

describe('selections and defaults (account_edi_proxy_user.py:15, 58-65)', () => {
  test("edi_mode values and labels are Odoo's", () => {
    expect(EDI_MODES).toEqual([
      { value: 'prod', label: 'Production mode' },
      { value: 'test', label: 'Test mode' },
      { value: 'demo', label: 'Demo mode' },
    ]);
  });

  test('the request timeout is 30 seconds', () => {
    expect(DEFAULT_PROXY_TIMEOUT_SECONDS).toBe(30);
  });
});

describe('getProxyUrls (account_edi_proxy_user.py:73-75)', () => {
  test('the base has no url', () => {
    expect(getProxyUrls()).toEqual({});
  });
});

describe('getServerUrl (account_edi_proxy_user.py:77-82)', () => {
  const proxyUrls = {
    peppol: { prod: 'https://peppol.prod', demo: 'https://peppol.demo' },
    pdp: { prod: 'https://pdp.prod' },
  };
  const user = { proxyType: 'peppol', ediMode: 'demo' };

  test('the user values are used when no argument is given', () => {
    expect(getServerUrl(proxyUrls, user)).toBe('https://peppol.demo');
  });

  test('an explicit type or mode wins', () => {
    expect(getServerUrl(proxyUrls, user, 'peppol', 'prod')).toBe('https://peppol.prod');
    expect(getServerUrl(proxyUrls, { proxyType: 'peppol', ediMode: 'prod' }, 'pdp')).toBe(
      'https://pdp.prod',
    );
    // Falsy arguments fall back to the user, like Python's `or`.
    expect(getServerUrl(proxyUrls, user, '', '')).toBe('https://peppol.demo');
  });

  test('a missing type or mode keeps the KeyError', () => {
    expect(() => getServerUrl(proxyUrls, user, 'unknown')).toThrow('KeyError: unknown');
    expect(() => getServerUrl(proxyUrls, user, 'pdp', 'test')).toThrow('KeyError: test');
  });
});

describe('filterProxyUsers (account_edi_proxy_user.py:84-87)', () => {
  test('keeps the company users of one proxy type in order', () => {
    const users = [
      { id: 1, proxyType: 'peppol' },
      { id: 2, proxyType: 'pdp' },
      { id: 3, proxyType: 'peppol' },
    ];
    expect(filterProxyUsers(users, 'peppol').map((user) => user.id)).toEqual([1, 3]);
    expect(filterProxyUsers(users, 'none')).toEqual([]);
  });
});

describe('getProxyIdentification (account_edi_proxy_user.py:89-95)', () => {
  test('the base hook identifies nobody', () => {
    expect(getProxyIdentification()).toBe(false);
  });
});

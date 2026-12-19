import { describe, expect, test } from 'bun:test';

import { MAIL_PROVIDERS, isGenericMailProvider } from '../index';

// Odoo 20 source: odoo-old/addons/iap/tools/iap_tools.py:21-48.

describe('isGenericMailProvider', () => {
  test('known providers are generic', () => {
    for (const domain of ['gmail.com', 'hotmail.fr', 'yahoo.co.uk', 'proton.me', 'example.com']) {
      expect(isGenericMailProvider(domain)).toBe(true);
    }
  });

  test('membership is exact, including the trailing-space entries', () => {
    expect(isGenericMailProvider('gmail.com ')).toBe(true);
    expect(isGenericMailProvider('gmail.com')).toBe(true);
    expect(isGenericMailProvider('gmail.com  ')).toBe(false);
  });

  test('a company domain is not generic', () => {
    expect(isGenericMailProvider('megaexample.com')).toBe(false);
    expect(isGenericMailProvider('test1')).toBe(false);
  });

  test('null and undefined are not providers', () => {
    expect(isGenericMailProvider(null)).toBe(false);
    expect(isGenericMailProvider(undefined)).toBe(false);
  });

  test('the whole source set is transcribed', () => {
    // 231 literal entries in the pinned iap_tools.py.
    expect(MAIL_PROVIDERS.size).toBe(231);
  });
});

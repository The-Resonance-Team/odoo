import { describe, expect, test } from 'bun:test';

import { jsonValuesEqual, parseGoogleAccountInfo, planGoogleCredential } from '../index';

// Odoo 20 source: cloud_storage_google/models/ir_attachment.py:15-28.

describe('parseGoogleAccountInfo (ir_attachment.py:23)', () => {
  test('parses the service account JSON document', () => {
    expect(parseGoogleAccountInfo('{"type": "service_account", "project_id": "p"}')).toEqual({
      type: 'service_account',
      project_id: 'p',
    });
  });

  test('invalid JSON throws like json.loads', () => {
    expect(() => parseGoogleAccountInfo('')).toThrow(SyntaxError);
    expect(() => parseGoogleAccountInfo('{oops')).toThrow(SyntaxError);
  });
});

describe('jsonValuesEqual', () => {
  test('objects compare unordered and arrays ordered', () => {
    expect(jsonValuesEqual({ a: 1, b: [2, 3] }, { b: [2, 3], a: 1 })).toBe(true);
    expect(jsonValuesEqual({ a: [2, 3] }, { a: [3, 2] })).toBe(false);
    expect(jsonValuesEqual({ a: { b: null } }, { a: { b: null } })).toBe(true);
    expect(jsonValuesEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(jsonValuesEqual('1', 1)).toBe(false);
    expect(jsonValuesEqual(null, null)).toBe(true);
    expect(jsonValuesEqual(undefined, undefined)).toBe(true);
    expect(jsonValuesEqual(null, undefined)).toBe(false);
  });
});

describe('planGoogleCredential (ir_attachment.py:18-28)', () => {
  const accountInfo = parseGoogleAccountInfo('{"type": "service_account", "private_key": "key"}');

  test('reuses the cached credential when the account info is equal', () => {
    const cached = parseGoogleAccountInfo('{"private_key": "key", "type": "service_account"}');
    expect(planGoogleCredential({ cachedAccountInfo: cached, accountInfo })).toEqual({
      kind: 'reuse',
    });
  });

  test('creates a credential when the cache is empty or different', () => {
    expect(planGoogleCredential({ cachedAccountInfo: undefined, accountInfo })).toEqual({
      kind: 'create',
      accountInfo,
    });
    expect(
      planGoogleCredential({
        cachedAccountInfo: parseGoogleAccountInfo('{"type": "service_account"}'),
        accountInfo,
      }),
    ).toEqual({ kind: 'create', accountInfo });
  });
});

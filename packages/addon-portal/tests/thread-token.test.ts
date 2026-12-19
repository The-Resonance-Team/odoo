import { describe, expect, test } from 'bun:test';

import {
  buildNotifyRecipientsGroups,
  constantEquals,
  getAllowedAccessParams,
  getPortalPartner,
  getThreadWithAccess,
  pythonTupleRepr,
  signToken,
  validateThreadWithHashPid,
  validateThreadWithToken,
} from '../index';

describe('token helpers (models/mail_thread.py, models/utils.py)', () => {
  test('Python tuple repr used by _sign_token', () => {
    expect(pythonTupleRepr(['mydb', 'abc', 7])).toBe("('mydb', 'abc', 7)");
    expect(pythonTupleRepr(['db', false, 42])).toBe("('db', False, 42)");
    expect(pythonTupleRepr(["it's", 'x"y', 1])).toBe(`("it's", 'x"y', 1)`);
    expect(pythonTupleRepr(['only'])).toBe("('only',)");
  });

  // Expected digests computed with Python's hmac.new(secret, repr(tuple), sha256).
  test('_sign_token (:58-75) signs the repr tuple with the database secret', () => {
    expect(signToken({ dbName: 'mydb', secret: 'secret', tokenFieldValue: 'abc', pid: 7 })).toBe(
      '0412a4c15aa3ae348810b61120f6f2cdc64c60cc5522e37d89a0fe848a8b730f',
    );
    expect(signToken({ dbName: 'db', secret: 'secret', tokenFieldValue: false, pid: 42 })).toBe(
      'dc9d603eb0f9b94a1fc4eee99172a4acd4cfd136db6d23b4deb79dac6516ef7a',
    );
    expect(signToken({ dbName: "it's", secret: 'k', tokenFieldValue: 'x"y', pid: 1 })).toBe(
      'be24effaa69caa2827a47778101725806edc1a75bb7bb1711c99ddfbb51ec257',
    );
  });

  test('consteq compares equal strings only', () => {
    expect(constantEquals('abc', 'abc')).toBe(true);
    expect(constantEquals('abc', 'abd')).toBe(false);
    expect(constantEquals('abc', 'ab')).toBe(false);
    expect(constantEquals('', '')).toBe(true);
  });

  test('validate_thread_with_hash_pid (utils.py:6-14)', () => {
    expect(validateThreadWithHashPid({ hash: null, pid: 3 })).toBe(false);
    expect(validateThreadWithHashPid({ hash: 'h', pid: null })).toBe(false);
    expect(validateThreadWithHashPid({ hash: 'h', pid: '3', threadSignToken: 'h' })).toBe(true);
    expect(
      validateThreadWithHashPid({ hash: 'p', pid: 3, threadSignToken: 'h', parentSignToken: 'p' }),
    ).toBe(true);
    expect(
      validateThreadWithHashPid({ hash: 'x', pid: 3, threadSignToken: 'h', parentSignToken: 'p' }),
    ).toBe(false);
    expect(
      validateThreadWithHashPid({ hash: 'p', pid: 3, threadSignToken: 'h', parentSignToken: '' }),
    ).toBe(false);
  });

  test('validate_thread_with_token (utils.py:16-18)', () => {
    expect(validateThreadWithToken('t', 't')).toBe(true);
    expect(validateThreadWithToken('t', 'u')).toBe(false);
    expect(validateThreadWithToken(null, 't')).toBe(false);
    expect(validateThreadWithToken('', '')).toBe(false);
  });

  test('get_portal_partner (utils.py:20-26) hash branch wins', () => {
    expect(
      getPortalPartner({ hash: 'h', pid: '8', threadSignToken: 'h', mailPartnerIds: [1] }),
    ).toEqual({ kind: 'partner', partnerId: 8 });
  });

  test('get_portal_partner token branch uses the first mail partner', () => {
    expect(
      getPortalPartner({ token: 't', threadTokenFieldValue: 't', mailPartnerIds: [4, 5] }),
    ).toEqual({ kind: 'mail-partner', partnerId: 4 });
    expect(
      getPortalPartner({ token: 't', threadTokenFieldValue: 't', mailPartnerIds: [] }),
    ).toEqual({
      kind: 'empty',
    });
  });

  test('get_portal_partner without a valid hash or token is empty', () => {
    expect(getPortalPartner({ hash: 'x', pid: 1, threadSignToken: 'h' })).toEqual({
      kind: 'empty',
    });
    expect(getPortalPartner({})).toEqual({ kind: 'empty' });
  });

  test('_get_allowed_access_params (:86-88) adds hash, pid and token', () => {
    expect([...getAllowedAccessParams(['access_token'])].sort()).toEqual([
      'access_token',
      'hash',
      'pid',
      'token',
    ]);
  });

  test('_get_thread_with_access (:90-96)', () => {
    expect(getThreadWithAccess({ threadId: 3, hasBaseAccess: true })).toEqual({
      granted: true,
      threadId: 3,
      sudo: false,
    });
    expect(
      getThreadWithAccess({
        threadId: 3,
        hasBaseAccess: false,
        hash: 'h',
        pid: 1,
        threadSignToken: 'h',
      }),
    ).toEqual({ granted: true, threadId: 3, sudo: true });
    expect(
      getThreadWithAccess({
        threadId: 3,
        hasBaseAccess: false,
        token: 't',
        threadTokenFieldValue: 't',
      }),
    ).toEqual({ granted: true, threadId: 3, sudo: true });
    expect(getThreadWithAccess({ threadId: 3, hasBaseAccess: false })).toEqual({
      granted: false,
    });
  });
});

describe('_notify_get_recipients_groups (models/mail_thread.py:15-56)', () => {
  const groups = [
    { name: 'customer', attrs: { active: true } },
    { name: 'portal', attrs: { active: false } },
  ];

  test('activates the portal group and prepends the customer group', () => {
    const result = buildNotifyRecipientsGroups({
      groups,
      portalEnabled: true,
      customerId: 5,
      accessLink: '/mail/view/model/1?access_token=t',
    });
    expect(result.map((group) => group.name)).toEqual(['portal_customer', 'customer', 'portal']);
    expect(result[2].attrs).toEqual({ active: true, has_button_access: true });
    expect(result[0].filter?.({ id: 5 })).toBe(true);
    expect(result[0].filter?.({ id: 6 })).toBe(false);
    expect(result[0].attrs).toEqual({
      active: true,
      button_access: { url: '/mail/view/model/1?access_token=t' },
      has_button_access: true,
    });
    // Odoo mutates the input group; this port does not.
    expect(groups[1].attrs).toEqual({ active: false });
  });

  test('no customer means only the portal activation', () => {
    const result = buildNotifyRecipientsGroups({
      groups,
      portalEnabled: true,
      customerId: null,
      accessLink: null,
    });
    expect(result.map((group) => group.name)).toEqual(['customer', 'portal']);
  });

  test('a non-portal thread returns the groups unchanged', () => {
    const result = buildNotifyRecipientsGroups({
      groups: [{ name: 'customer', attrs: {} }],
      portalEnabled: false,
      customerId: null,
      accessLink: null,
    });
    expect(result).toEqual([{ name: 'customer', attrs: {} }]);
  });

  test('a missing portal group raises like StopIteration', () => {
    expect(() =>
      buildNotifyRecipientsGroups({
        groups: [{ name: 'customer', attrs: {} }],
        portalEnabled: true,
        customerId: null,
        accessLink: null,
      }),
    ).toThrow("no 'portal' recipient group");
  });
});

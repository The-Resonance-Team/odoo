import { describe, expect, test } from 'bun:test';

import {
  collectFollowerResIds,
  computeFollowerInfo,
  resolveUserPartner,
} from '@odoo/addon-website-mail';
import type { FollowerRow } from '@odoo/addon-website-mail';

// Odoo 20 source: odoo-old/addons/website_mail/controllers/main.py:59-99.
// website_mail ships no tests; the expected values are transcribed from the
// source.

describe('resolveUserPartner (main.py:93-99)', () => {
  test('a logged-in user resolves to their own partner', () => {
    expect(
      resolveUserPartner({ isPublicUser: false, userPartnerId: 7n, sessionPartnerId: 9n }),
    ).toBe(7n);
  });

  test('a public visitor resolves to the session partner', () => {
    expect(
      resolveUserPartner({ isPublicUser: true, userPartnerId: 7n, sessionPartnerId: 9n }),
    ).toBe(9n);
  });

  test('a public visitor without a session partner has none', () => {
    expect(resolveUserPartner({ isPublicUser: true, userPartnerId: 7n })).toBeNull();
    expect(
      resolveUserPartner({ isPublicUser: true, userPartnerId: 7n, sessionPartnerId: null }),
    ).toBeNull();
  });

  test('a falsy session id is the empty recordset, so none', () => {
    expect(
      resolveUserPartner({ isPublicUser: true, userPartnerId: 7n, sessionPartnerId: 0n }),
    ).toBeNull();
  });
});

describe('computeFollowerInfo (main.py:88-91)', () => {
  test('a logged-in user is flagged and carries the partner email', () => {
    expect(
      computeFollowerInfo({
        isPublicUser: false,
        partner: { id: 7n, email: 'admin@yourcompany.example.com' },
      }),
    ).toEqual({ is_user: true, email: 'admin@yourcompany.example.com' });
  });

  test('a public visitor is not flagged', () => {
    expect(
      computeFollowerInfo({
        isPublicUser: true,
        partner: { id: 9n, email: 'visitor@example.com' },
      }),
    ).toEqual({ is_user: false, email: 'visitor@example.com' });
  });

  test('without a partner the email is the empty string', () => {
    expect(computeFollowerInfo({ isPublicUser: true, partner: null })).toEqual({
      is_user: false,
      email: '',
    });
  });

  test('the is_user flag does not depend on the partner', () => {
    expect(computeFollowerInfo({ isPublicUser: false, partner: null }).is_user).toBe(true);
  });
});

describe('collectFollowerResIds (main.py:75-86)', () => {
  const records = { 'res.model': [1n, 2n, 3n], 'res.model2': [1n] };
  const rows: FollowerRow[] = [
    { resModel: 'res.model', resId: 1n, partnerId: 10n },
    { resModel: 'res.model', resId: 3n, partnerId: 10n },
    { resModel: 'res.model', resId: 2n, partnerId: 11n },
    { resModel: 'res.model2', resId: 1n, partnerId: 10n },
    { resModel: 'other.model', resId: 1n, partnerId: 10n },
  ];

  test('keeps the records the partner follows, per model', () => {
    expect(collectFollowerResIds(records, rows, 10n)).toEqual({
      'res.model': [1n, 3n],
      'res.model2': [1n],
    });
  });

  test('another partner gets their own rows', () => {
    expect(collectFollowerResIds(records, rows, 11n)).toEqual({
      'res.model': [2n],
      'res.model2': [],
    });
  });

  test('every requested model is present even without a match', () => {
    expect(collectFollowerResIds({ 'res.model': [1n], 'res.empty': [5n] }, rows, 10n)).toEqual({
      'res.model': [1n],
      'res.empty': [],
    });
  });

  test('no partner means an empty result, not one key per model', () => {
    expect(collectFollowerResIds(records, rows, null)).toEqual({});
    expect(collectFollowerResIds(records, rows, 0n)).toEqual({});
  });

  test('a res_id outside the requested ids is not followed', () => {
    expect(collectFollowerResIds({ 'res.model': [1n] }, rows, 10n)).toEqual({
      'res.model': [1n],
    });
  });

  test('duplicate rows collapse like _read_group', () => {
    const duplicated: FollowerRow[] = [
      { resModel: 'res.model', resId: 1n, partnerId: 10n },
      { resModel: 'res.model', resId: 1n, partnerId: 10n },
    ];
    expect(collectFollowerResIds({ 'res.model': [1n] }, duplicated, 10n)).toEqual({
      'res.model': [1n],
    });
  });
});

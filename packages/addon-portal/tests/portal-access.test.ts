import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_ACCESS_URL,
  DEFAULT_ACCESS_WARNING,
  buildShareActionContext,
  buildShareUrl,
  getAccessAction,
  getPortalUrl,
  planAccessToken,
  searchAccessToken,
} from '../index';

describe('portal.mixin access helpers (models/portal_mixin.py)', () => {
  test('field defaults', () => {
    expect(DEFAULT_ACCESS_URL).toBe('#');
    expect(DEFAULT_ACCESS_WARNING).toBe('');
  });

  test('_search_access_token (:21-24) only supports in/not in', () => {
    expect(searchAccessToken('in', ['a', 'b'])).toEqual([['access_token', 'in', ['a', 'b']]]);
    expect(searchAccessToken('not in', ['a'])).toEqual([['access_token', 'not in', ['a']]]);
    expect(searchAccessToken('=', ['a'])).toBeNull();
    expect(searchAccessToken('like', ['a'])).toBeNull();
  });

  test('_portal_ensure_token (:34-39) keeps or generates the token', () => {
    expect(planAccessToken('existing', 'generated')).toEqual({
      token: 'existing',
      write: false,
    });
    expect(planAccessToken(false, 'generated')).toEqual({ token: 'generated', write: true });
    expect(planAccessToken(null, 'generated')).toEqual({ token: 'generated', write: true });
    expect(planAccessToken('', 'generated')).toEqual({ token: 'generated', write: true });
  });
});

describe('_get_share_url (models/portal_mixin.py:41-72)', () => {
  test('redirect form carries model and res_id', () => {
    expect(
      buildShareUrl({ accessUrl: '/my/x', redirect: true, model: 'sale.order', resId: 7 }),
    ).toEqual({
      url: '/mail/view?model=sale.order&res_id=7',
      tokenToWrite: null,
    });
  });

  test('no parameter still leaves the trailing question mark', () => {
    expect(buildShareUrl({ accessUrl: '#' })).toEqual({ url: '#?', tokenToWrite: null });
  });

  test('existing token is not written', () => {
    expect(buildShareUrl({ accessUrl: '/my/x', hasAccessToken: true, accessToken: 'abc' })).toEqual(
      { url: '/my/x?access_token=abc', tokenToWrite: null },
    );
  });

  test('missing token is generated and written', () => {
    expect(
      buildShareUrl({
        accessUrl: '/my/x',
        hasAccessToken: true,
        accessToken: false,
        generatedAccessToken: 'uuid-1',
      }),
    ).toEqual({ url: '/my/x?access_token=uuid-1', tokenToWrite: 'uuid-1' });
  });

  test('share_token false skips the token but keeps pid and hash', () => {
    expect(
      buildShareUrl({
        accessUrl: '/my/x',
        shareToken: false,
        hasAccessToken: true,
        accessToken: 'abc',
        pid: 3,
        hash: 'deadbeef',
      }),
    ).toEqual({ url: '/my/x?pid=3&hash=deadbeef', tokenToWrite: null });
  });

  test('parameter order matches the Odoo dict', () => {
    expect(
      buildShareUrl({
        accessUrl: '/my/x',
        redirect: true,
        model: 'res.partner',
        resId: 1,
        hasAccessToken: true,
        accessToken: 't',
        pid: 9,
        hash: 'h',
        signupAuthParams: { signup_token: 's', signup_type: 'p' },
      }),
    ).toEqual({
      url: '/mail/view?model=res.partner&res_id=1&access_token=t&pid=9&hash=h&signup_token=s&signup_type=p',
      tokenToWrite: null,
    });
  });
});

describe('get_portal_url (models/portal_mixin.py:121-147)', () => {
  test('assembles every query part in order', () => {
    expect(
      getPortalUrl({
        accessUrl: '/my/orders',
        suffix: '/detail',
        accessToken: 't',
        reportType: 'pdf',
        download: true,
        queryString: '&&a=b',
        anchor: 'top',
      }),
    ).toEqual({
      url: '/my/orders/detail?access_token=t&report_type=pdf&download=true&a=b#top',
      tokenToWrite: null,
    });
  });

  test('without parameters there is no question mark', () => {
    expect(getPortalUrl({ accessUrl: '/my/orders', shareToken: false })).toEqual({
      url: '/my/orders',
      tokenToWrite: null,
    });
  });

  test('a missing token is planned for writing', () => {
    expect(getPortalUrl({ accessUrl: '/x', accessToken: null, generatedAccessToken: 'u' })).toEqual(
      { url: '/x?access_token=u', tokenToWrite: 'u' },
    );
  });
});

describe('action_share and _get_access_action (models/portal_mixin.py:74-119)', () => {
  test('share context: active keys first, action context overrides', () => {
    expect(buildShareActionContext(4, 'sale.order', { active_id: 9, extra: true })).toEqual({
      active_id: 9,
      active_model: 'sale.order',
      extra: true,
    });
  });

  const base = {
    accessUrl: '/my/x',
    shareUrl: '/my/x?access_token=t',
    resId: 11,
  };

  test('access_uid without read access falls back to super', () => {
    expect(getAccessAction({ ...base, accessUid: 5, accessUidAllowed: false })).toEqual({
      kind: 'super',
    });
  });

  test('share user with read access gets the share url', () => {
    expect(
      getAccessAction({
        ...base,
        accessUid: 5,
        accessUidAllowed: true,
        userShare: true,
        accessAllowed: true,
      }),
    ).toEqual({ kind: 'url', url: '/my/x?access_token=t', target: 'self', resId: 11 });
  });

  test('share user without access and no force falls back to super', () => {
    expect(getAccessAction({ ...base, userShare: true, accessAllowed: false })).toEqual({
      kind: 'super',
    });
  });

  test('forced website without access returns the raw access url', () => {
    expect(getAccessAction({ ...base, forceWebsite: true, accessAllowed: false })).toEqual({
      kind: 'url',
      url: '/my/x',
      target: 'self',
      resId: 11,
    });
  });

  test('forced website with access still returns the share url', () => {
    expect(getAccessAction({ ...base, forceWebsite: true, accessAllowed: true })).toEqual({
      kind: 'url',
      url: '/my/x?access_token=t',
      target: 'self',
      resId: 11,
    });
  });

  test('plain backend user falls back to super', () => {
    expect(getAccessAction({ ...base, userShare: false, forceWebsite: false })).toEqual({
      kind: 'super',
    });
  });
});

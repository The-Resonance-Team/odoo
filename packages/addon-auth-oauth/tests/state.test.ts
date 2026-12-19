import { describe, expect, test } from 'bun:test';

import {
  buildOAuthState,
  buildOeaState,
  cleanOAuthContext,
  normalizeOAuthRedirect,
  parseOAuthState,
  resolveOeaDatabase,
  resolveSigninRedirect,
  serializeOAuthState,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_oauth/controllers/main.py:49-61,
// 99-132, 160-188.

const URL_ROOT = 'http://localhost:8069/';

describe('normalizeOAuthRedirect (main.py:49-52)', () => {
  test('a missing redirect defaults to web, made absolute', () => {
    expect(normalizeOAuthRedirect(undefined, URL_ROOT)).toBe('http://localhost:8069/web');
    expect(normalizeOAuthRedirect('', URL_ROOT)).toBe('http://localhost:8069/web');
  });

  test('a relative redirect gets the request root and drops one slash', () => {
    expect(normalizeOAuthRedirect('/odoo', URL_ROOT)).toBe('http://localhost:8069/odoo');
    expect(normalizeOAuthRedirect('odoo', URL_ROOT)).toBe('http://localhost:8069/odoo');
    expect(normalizeOAuthRedirect('/web?x=1', URL_ROOT)).toBe('http://localhost:8069/web?x=1');
  });

  test('protocol-relative and absolute http(s) redirects are kept', () => {
    expect(normalizeOAuthRedirect('//example.com/x', URL_ROOT)).toBe('//example.com/x');
    expect(normalizeOAuthRedirect('http://example.com/x', URL_ROOT)).toBe('http://example.com/x');
    expect(normalizeOAuthRedirect('https://example.com/x', URL_ROOT)).toBe('https://example.com/x');
  });

  test('the prefix check is case-sensitive like Python startswith', () => {
    expect(normalizeOAuthRedirect('HTTP://example.com', URL_ROOT)).toBe(
      'http://localhost:8069/HTTP://example.com',
    );
  });
});

describe('buildOAuthState (main.py:49-61)', () => {
  test('stores database, provider, quoted redirect and token in order', () => {
    const state = buildOAuthState({
      db: 'db1',
      providerId: 7,
      redirect: '/odoo',
      urlRoot: URL_ROOT,
      token: 'tok',
    });
    expect(state).toEqual({
      d: 'db1',
      p: 7,
      r: 'http%3A%2F%2Flocalhost%3A8069%2Fodoo',
      t: 'tok',
    });
    expect(Object.keys(state)).toEqual(['d', 'p', 'r', 't']);
  });

  test('the token is added only when truthy', () => {
    expect(
      buildOAuthState({
        db: 'db1',
        providerId: 7,
        urlRoot: URL_ROOT,
        token: '',
      }),
    ).toEqual({
      d: 'db1',
      p: 7,
      r: 'http%3A%2F%2Flocalhost%3A8069%2Fweb',
    });
  });
});

describe('serializeOAuthState (main.py:43,188)', () => {
  test('matches Python json.dumps output', () => {
    expect(
      serializeOAuthState(
        buildOAuthState({
          db: 'db1',
          providerId: 7,
          redirect: '/odoo',
          urlRoot: URL_ROOT,
        }),
      ),
    ).toBe('{"d": "db1", "p": 7, "r": "http%3A%2F%2Flocalhost%3A8069%2Fodoo"}');
  });

  test('escapes non-ASCII with ensure_ascii', () => {
    expect(serializeOAuthState({ d: 'db1', p: 7, r: 'web', t: 'tok én' })).toBe(
      '{"d": "db1", "p": 7, "r": "web", "t": "tok \\u00e9n"}',
    );
  });

  test('serializes the oea state', () => {
    expect(serializeOAuthState(buildOeaState('db1', 7))).toBe(
      '{"d": "db1", "p": 7, "c": {"no_user_creation": true}}',
    );
  });
});

describe('parseOAuthState (main.py:99-132)', () => {
  test('reads the required and optional keys', () => {
    expect(
      parseOAuthState('{"d":"db1","p":7,"r":"web","t":"tok","a":12,"m":"menu","c":{"x":1}}'),
    ).toEqual({
      ok: true,
      state: {
        d: 'db1',
        p: 7,
        r: 'web',
        t: 'tok',
        a: 12,
        m: 'menu',
        c: { x: 1 },
      },
    });
  });

  test('invalid JSON is reported', () => {
    expect(parseOAuthState('not json')).toEqual({
      ok: false,
      error: 'invalid-json',
    });
  });

  test('a non-object, a missing key or a mistyped key is invalid', () => {
    for (const raw of [
      '[]',
      'null',
      '"x"',
      '{"p":1}',
      '{"d":"db1"}',
      '{"d":1,"p":1}',
      '{"d":"db1","p":{}}',
      '{"d":"db1","p":1,"r":2}',
      '{"d":"db1","p":1,"t":2}',
      '{"d":"db1","p":1,"a":true}',
      '{"d":"db1","p":1,"c":[]}',
    ]) {
      expect(parseOAuthState(raw)).toEqual({ ok: false, error: 'invalid-state' });
    }
  });
});

describe('cleanOAuthContext (main.py:110, odoo/tools/misc.py:927-931)', () => {
  test('drops keys starting with default_', () => {
    expect(cleanOAuthContext({ default_x: 1, y: 2, default_: 3, z: false })).toEqual({
      y: 2,
      z: false,
    });
  });
});

describe('resolveSigninRedirect (main.py:123-132)', () => {
  test('the unquoted redirect wins', () => {
    expect(resolveSigninRedirect({ r: 'http%3A%2F%2Fexample.com%2Fweb%3Fa%3D1' })).toBe(
      'http://example.com/web?a=1',
    );
  });

  test('then the action, then the menu, else /odoo', () => {
    expect(resolveSigninRedirect({ a: 12 })).toBe('/odoo/action-12');
    expect(resolveSigninRedirect({ m: 5 })).toBe('/odoo?menu_id=5');
    expect(resolveSigninRedirect({})).toBe('/odoo');
    expect(resolveSigninRedirect({ r: '', a: 12 })).toBe('/odoo/action-12');
  });

  test('a relative redirect is returned as decoded', () => {
    expect(resolveSigninRedirect({ r: 'web' })).toBe('web');
  });
});

describe('buildOeaState and resolveOeaDatabase (main.py:160-188)', () => {
  test('the oea state forbids user creation', () => {
    expect(buildOeaState('db1', 7)).toEqual({
      d: 'db1',
      p: 7,
      c: { no_user_creation: true },
    });
  });

  test('the db parameter wins, then the request database, else null', () => {
    expect(resolveOeaDatabase('db1', 'db2')).toBe('db1');
    expect(resolveOeaDatabase('', 'db2')).toBe('db2');
    expect(resolveOeaDatabase(undefined, 'db2')).toBe('db2');
    expect(resolveOeaDatabase(null, null)).toBeNull();
  });
});

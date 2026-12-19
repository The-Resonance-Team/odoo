import { describe, expect, test } from 'bun:test';

import { escapeLikeValue, ilikeMatch, websiteDomain } from '../index';

// Odoo 20 sources: odoo/tools/sql.py and addons/website (LIKE/=ilike usage).

describe('ilikeMatch (SQL =ilike)', () => {
  test('the match is case-insensitive and anchored', () => {
    expect(ilikeMatch('/Shop', '/shop')).toBe(true);
    expect(ilikeMatch('/shop/product', '/shop')).toBe(false);
  });

  test('% matches any sequence and _ one character', () => {
    expect(ilikeMatch('/shop/product', '/shop/%')).toBe(true);
    expect(ilikeMatch('/shop', '/sh_p')).toBe(true);
    expect(ilikeMatch('/shop', '/sh_')).toBe(false);
  });

  test('a backslash escapes a wildcard', () => {
    expect(ilikeMatch('/100%', '/100\\%')).toBe(true);
    expect(ilikeMatch('/1000', '/100\\%')).toBe(false);
    expect(ilikeMatch('/a_b', '/a\\_b')).toBe(true);
  });
});

describe('escapeLikeValue (odoo/tools/sql.py:664-666)', () => {
  test('backslashes, % and _ are escaped in that order', () => {
    expect(escapeLikeValue('50%_off')).toBe('50\\%\\_off');
    expect(escapeLikeValue('a\\b')).toBe('a\\\\b');
  });
});

describe('websiteDomain (website.py:118-119)', () => {
  test('the generic records and every website id are included', () => {
    expect(websiteDomain([1, 2])).toEqual(['website_id', 'in', [false, 1, 2]]);
    expect(websiteDomain([])).toEqual(['website_id', 'in', [false]]);
  });
});

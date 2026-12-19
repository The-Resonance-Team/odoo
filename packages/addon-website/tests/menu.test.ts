import { describe, expect, test } from 'bun:test';

import { buildMenuTree, cleanMenuUrl, computeMenuUrl, isMenuActive } from '../index';

// Odoo 20 source: addons/website/models/website_menu.py.

describe('computeMenuUrl (website_menu.py:73-78)', () => {
  test('a mega menu or a container is a # link', () => {
    expect(
      computeMenuUrl({ isMegaMenu: true, hasChildren: false, pageUrl: '/x', manualUrl: null }),
    ).toBe('#');
    expect(
      computeMenuUrl({ isMegaMenu: false, hasChildren: true, pageUrl: '/x', manualUrl: null }),
    ).toBe('#');
  });

  test('the page URL wins over the manual URL, then #', () => {
    expect(
      computeMenuUrl({ isMegaMenu: false, hasChildren: false, pageUrl: '/x', manualUrl: '/y' }),
    ).toBe('/x');
    expect(
      computeMenuUrl({ isMegaMenu: false, hasChildren: false, pageUrl: null, manualUrl: '/y' }),
    ).toBe('/y');
    expect(
      computeMenuUrl({ isMegaMenu: false, hasChildren: false, pageUrl: null, manualUrl: null }),
    ).toBe('#');
    expect(
      computeMenuUrl({ isMegaMenu: false, hasChildren: false, pageUrl: '', manualUrl: '/y' }),
    ).toBe('#');
  });
});

describe('cleanMenuUrl (website_menu.py:275-284)', () => {
  test('anchors top and bottom are left alone', () => {
    expect(cleanMenuUrl('#top')).toBe('#top');
    expect(cleanMenuUrl('#bottom')).toBe('#bottom');
  });

  test('a bare anchor gets a / prefix', () => {
    expect(cleanMenuUrl('#')).toBe('/#');
    expect(cleanMenuUrl('#anchor')).toBe('/#anchor');
  });

  test('mail-like URLs get mailto, others a leading slash', () => {
    expect(cleanMenuUrl('me@example.com')).toBe('mailto:me@example.com');
    expect(cleanMenuUrl('mailto:me@example.com')).toBe('mailto:me@example.com');
    expect(cleanMenuUrl('example.com/x')).toBe('/example.com/x');
    expect(cleanMenuUrl('http://example.com')).toBe('http://example.com');
    expect(cleanMenuUrl('/already')).toBe('/already');
  });
});

describe('isMenuActive (website_menu.py:286-341)', () => {
  const base = {
    menuUrl: '/contactus',
    hasChildren: false,
    requestUrl: 'http://localhost:8069/contactus',
  };

  test('same path, no query, no domain is active', () => {
    expect(isMenuActive(base)).toBe(true);
  });

  test('the anchor is ignored', () => {
    expect(isMenuActive({ ...base, menuUrl: '/contactus#anchor' })).toBe(true);
  });

  test('query parameters must be a subset of the request ones', () => {
    expect(isMenuActive({ ...base, menuUrl: '/contactus?qs=1' })).toBe(false);
    expect(
      isMenuActive({
        ...base,
        menuUrl: '/contactus?qs=1',
        requestUrl: 'http://localhost:8069/contactus?qs=1',
      }),
    ).toBe(true);
    expect(
      isMenuActive({
        ...base,
        menuUrl: '/contactus?qs=1',
        requestUrl: 'http://localhost:8069/contactus?qs=1&extra=1',
      }),
    ).toBe(true);
    expect(
      isMenuActive({
        ...base,
        menuUrl: '/contactus?qs=1',
        requestUrl: 'http://localhost:8069/contactus?qs=2',
      }),
    ).toBe(false);
  });

  test('the menu domain must match the request domain when set', () => {
    expect(
      isMenuActive({
        ...base,
        menuUrl: 'http://localhost.com:8069/contactus',
        requestUrl: 'http://example.com:8069/contactus',
      }),
    ).toBe(false);
    expect(
      isMenuActive({
        ...base,
        menuUrl: 'http://localhost.com:8069/contactus',
        requestUrl: 'http://localhost.com:8069/contactus',
      }),
    ).toBe(true);
  });

  test('different paths are not active', () => {
    expect(isMenuActive({ ...base, requestUrl: 'http://localhost:8069/other' })).toBe(false);
  });

  test('a page-linked menu requires the exact path, not only the same unslug', () => {
    const unslugUrl = (path: string) => path.replace(/-\d+$/, '');
    expect(
      isMenuActive({
        menuUrl: '/sub/slug-3',
        hasChildren: false,
        requestUrl: 'http://localhost:8069/sub/slug-3',
        pageId: 7,
        unslugUrl,
      }),
    ).toBe(true);
    expect(
      isMenuActive({
        menuUrl: '/sub/slug-3',
        hasChildren: false,
        requestUrl: 'http://localhost:8069/sub/slug-2',
        pageId: 7,
        unslugUrl,
      }),
    ).toBe(false);
  });

  test('a container is active when one child is', () => {
    expect(
      isMenuActive({
        menuUrl: '/',
        hasChildren: true,
        requestUrl: 'http://localhost:8069/x',
        childrenActive: [false, true],
      }),
    ).toBe(true);
    expect(
      isMenuActive({
        menuUrl: '/',
        hasChildren: true,
        requestUrl: 'http://localhost:8069/x',
        childrenActive: [false],
      }),
    ).toBe(false);
  });

  test('a mega menu is never active and there is no active without a request', () => {
    expect(isMenuActive({ ...base, isMegaMenu: true })).toBe(false);
    expect(isMenuActive({ ...base, requestUrl: null })).toBe(false);
  });
});

describe('buildMenuTree (website_menu.py:343-366)', () => {
  test('the tree carries the fields, the children and the homepage flag', () => {
    const tree = buildMenuTree(
      {
        id: 1,
        name: 'Root',
        url: '/shop',
        newWindow: true,
        isMegaMenu: false,
        sequence: 3,
        parentId: null,
        children: [
          {
            id: 2,
            name: 'Child',
            url: '/',
            newWindow: false,
            isMegaMenu: false,
            sequence: 1,
            parentId: 1,
            children: [],
          },
        ],
      },
      '/shop',
    );
    expect(tree.fields).toEqual({
      id: 1,
      name: 'Root',
      url: '/shop',
      new_window: true,
      is_mega_menu: false,
      sequence: 3,
      parent_id: null,
    });
    expect(tree.is_homepage).toBe(true);
    expect(tree.children[0].is_homepage).toBe(false);
  });

  test('without a homepage URL, / is the homepage', () => {
    const tree = buildMenuTree(
      {
        id: 1,
        name: 'Home',
        url: '/',
        newWindow: false,
        isMegaMenu: false,
        sequence: 1,
        parentId: null,
        children: [],
      },
      '',
    );
    expect(tree.is_homepage).toBe(true);
  });
});

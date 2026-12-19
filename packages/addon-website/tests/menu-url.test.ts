import { describe, expect, test } from 'bun:test';

import { resolveMenuUrlInput, searchMenuUrl } from '../index';

// Odoo 20 source: addons/website/models/website_menu.py.

describe('searchMenuUrl (website_menu.py:134-141)', () => {
  test('# values and negative operators are delegated', () => {
    expect(searchMenuUrl('=', '#')).toEqual({ delegate: true });
    expect(searchMenuUrl('=', '/x#anchor')).toEqual({ delegate: true });
    expect(searchMenuUrl('!=', '/x')).toEqual({ delegate: true });
  });

  test('other searches match the page or manual URL', () => {
    expect(searchMenuUrl('ilike', '/x')).toEqual({
      delegate: false,
      combine: 'or',
      fields: ['page_id.url', 'manual_url'],
      operator: 'ilike',
      value: '/x',
    });
  });
});

describe('resolveMenuUrlInput (website_menu.py:80-131)', () => {
  const findPage = () => null;
  const routeExists = () => false;

  test('an empty URL clears both fields', () => {
    expect(resolveMenuUrlInput({ url: '', pageId: 3, findPage, routeExists })).toEqual({
      pageId: null,
      manualUrl: '',
    });
  });

  test('a bare anchor is prefixed by the referer path and unlinks the page', () => {
    expect(
      resolveMenuUrlInput({
        url: '#anchor',
        pageId: 3,
        hasRequest: true,
        refererPath: '/prev',
        findPage,
        routeExists,
      }),
    ).toEqual({ pageId: null, manualUrl: '/prev#anchor' });
    expect(
      resolveMenuUrlInput({
        url: '#top',
        pageId: 3,
        hasRequest: true,
        refererPath: '/prev',
        findPage,
        routeExists,
      }),
    ).toEqual({ pageId: null, manualUrl: '#top' });
    expect(resolveMenuUrlInput({ url: '#anchor', pageId: 3, findPage, routeExists })).toEqual({
      pageId: null,
      manualUrl: '#anchor',
    });
  });

  test('a known page is linked and the manual URL cleared', () => {
    expect(
      resolveMenuUrlInput({
        url: '/x',
        pageId: null,
        findPage: (urls) => (urls.includes('/x') ? 9 : null),
        routeExists,
      }),
    ).toEqual({ pageId: 9, manualUrl: '' });
  });

  test('a controller route or an external URL becomes a manual link', () => {
    expect(
      resolveMenuUrlInput({
        url: '/route',
        pageId: 4,
        findPage,
        routeExists: (url) => url === '/route',
      }),
    ).toEqual({ pageId: null, manualUrl: '/route' });
    expect(
      resolveMenuUrlInput({ url: 'https://example.com/x', pageId: 4, findPage, routeExists }),
    ).toEqual({
      pageId: null,
      manualUrl: 'https://example.com/x',
    });
  });

  test('another internal URL is rewritten on the linked page', () => {
    expect(resolveMenuUrlInput({ url: '/new-path', pageId: 4, findPage, routeExists })).toEqual({
      pageId: 4,
      manualUrl: '',
      rewritePageUrl: '/new-path',
    });
  });

  test('without a linked page, the URL stays manual', () => {
    expect(resolveMenuUrlInput({ url: '/x', pageId: null, findPage, routeExists })).toEqual({
      pageId: null,
      manualUrl: '/x',
    });
  });
});

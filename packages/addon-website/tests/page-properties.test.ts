import { describe, expect, test } from 'bun:test';

import {
  computeIsHomepagePage,
  computeIsHomepageProperties,
  getMenuDomain,
  getMenuLookup,
  planHomepageUpdate,
} from '../index';

// Odoo 20 sources: addons/website/models/website_page_properties.py and website_page.py.

describe('menu lookup (website_page_properties.py:30-45)', () => {
  test('a page target also matches on the page id', () => {
    const lookup = getMenuLookup({
      websiteId: 1,
      menuRootId: 5,
      url: '/x',
      targetIsPage: true,
      targetId: 7,
    });
    expect(lookup).toEqual({ websiteId: 1, menuRootId: 5, url: '/x', pageId: 7 });
    expect(getMenuDomain(lookup)).toEqual([
      ['website_id', '=', 1],
      ['id', 'child_of', 5],
      ['page_id', '=', 7],
      ['url', '=', '/x'],
    ]);
  });

  test('a non-page target matches on the URL only', () => {
    expect(
      getMenuDomain(getMenuLookup({ websiteId: 1, menuRootId: 5, url: '/x', targetIsPage: false })),
    ).toEqual([
      ['website_id', '=', 1],
      ['id', 'child_of', 5],
      ['url', '=', '/x'],
    ]);
  });
});

describe('homepage page properties (website_page_properties.py:108-130, 223-241)', () => {
  test('the / route is a homepage in the base properties form', () => {
    expect(computeIsHomepageProperties({ url: '/', homepageUrl: '' })).toBe(true);
    expect(computeIsHomepageProperties({ url: '/', homepageUrl: '/shop' })).toBe(true);
    expect(computeIsHomepageProperties({ url: '/shop', homepageUrl: '/shop' })).toBe(true);
    expect(computeIsHomepageProperties({ url: '/shop', homepageUrl: '' })).toBe(false);
  });

  test('the page properties compare with the default language URL', () => {
    expect(computeIsHomepagePage({ urlInDefaultLang: '/shop', homepageUrl: '' })).toBe(false);
    expect(computeIsHomepagePage({ urlInDefaultLang: '/shop', homepageUrl: '/shop' })).toBe(true);
    expect(computeIsHomepagePage({ urlInDefaultLang: '/', homepageUrl: '' })).toBe(true);
  });

  test('setting the homepage writes the URL except for /, unsetting clears it', () => {
    expect(planHomepageUpdate({ isHomepage: true, url: '/shop' })).toBe('/shop');
    expect(planHomepageUpdate({ isHomepage: true, url: '/' })).toBeNull();
    expect(planHomepageUpdate({ isHomepage: false, url: '/shop' })).toBe(false);
  });
});

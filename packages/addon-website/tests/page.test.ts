import { describe, expect, test } from 'bun:test';

import {
  computeIsHomepage,
  computeParentIds,
  getMostSpecificPages,
  getUniqueKey,
  matchPageInfo,
  planUrlUpdate,
  shouldServePage,
} from '../index';

// Odoo 20 sources: addons/website/models/website_page.py and
// addons/website/models/website_page_properties.py.

describe('computeIsHomepage (website_page.py:83-87)', () => {
  test('a page at / of the current website is the homepage without homepage URL', () => {
    expect(computeIsHomepage({ url: '/', homepageUrl: '', pageWebsiteId: 1, websiteId: 1 })).toBe(
      true,
    );
  });

  test('the homepage URL wins over the / rule', () => {
    expect(
      computeIsHomepage({ url: '/', homepageUrl: '/shop', pageWebsiteId: 1, websiteId: 1 }),
    ).toBe(false);
    expect(
      computeIsHomepage({ url: '/shop', homepageUrl: '/shop', pageWebsiteId: 1, websiteId: 1 }),
    ).toBe(true);
  });

  test('a page of another website is not the homepage', () => {
    expect(computeIsHomepage({ url: '/', homepageUrl: '', pageWebsiteId: 2, websiteId: 1 })).toBe(
      false,
    );
  });
});

describe('getMostSpecificPages (website_page.py:117-138)', () => {
  test('a website-specific page shadows the generic one with the same URL', () => {
    const pages = [
      { id: 1, url: '/a', websiteId: null, key: 'generic-a' },
      { id: 2, url: '/a', websiteId: 3, key: 'specific-a' },
    ];
    expect(getMostSpecificPages(pages)).toEqual([2]);
  });

  test('a generic page is kept only when its key is unique', () => {
    const pages = [
      { id: 1, url: '/b', websiteId: null, key: 'shared' },
      { id: 2, url: '/c', websiteId: null, key: 'shared' },
      { id: 3, url: '/d', websiteId: null, key: 'unique' },
    ];
    expect(getMostSpecificPages(pages)).toEqual([3]);
  });

  test('pages are ordered by URL', () => {
    const pages = [
      { id: 1, url: '/z', websiteId: null, key: 'z' },
      { id: 2, url: '/a', websiteId: null, key: 'a' },
    ];
    expect(getMostSpecificPages(pages)).toEqual([2, 1]);
  });
});

describe('computeParentIds (website_page.py:72-80)', () => {
  const parents: Record<number, number | null> = { 2: 3, 3: null };

  test('parent ids are returned from the root to the direct parent', () => {
    expect(computeParentIds(1, 2, (id) => parents[id])).toEqual({
      parentIds: [3, 2],
      circular: false,
    });
  });

  test('a circular hierarchy is detected', () => {
    expect(computeParentIds(1, 1, (id) => parents[id])).toEqual({ parentIds: [], circular: true });
  });
});

describe('planUrlUpdate (website_page.py:190-214)', () => {
  test('the new URL is made unique', () => {
    expect(
      planUrlUpdate({
        currentUrl: '/old',
        newUrl: '/new',
        existingUrls: ['/new', '/new-1'],
        lang: 'en_US',
        websiteDefaultLang: 'en_US',
        homepageUrl: '/other',
      }),
    ).toEqual({ url: '/new-2', homepageUrl: '/other' });
  });

  test('the homepage follows the old URL in the default language', () => {
    expect(
      planUrlUpdate({
        currentUrl: '/old',
        newUrl: '/new',
        existingUrls: [],
        lang: 'en_US',
        websiteDefaultLang: 'en_US',
        homepageUrl: '/old',
      }),
    ).toEqual({ url: '/new', homepageUrl: '/new' });
  });

  test('the homepage is untouched in another language', () => {
    expect(
      planUrlUpdate({
        currentUrl: '/old',
        newUrl: '/new',
        existingUrls: [],
        lang: 'fr_FR',
        websiteDefaultLang: 'en_US',
        homepageUrl: '/old',
      }),
    ).toEqual({ url: '/new', homepageUrl: '/old' });
  });
});

describe('matchPageInfo (website_page.py:420-454)', () => {
  const page = (
    id: number,
    url: string,
    websiteId: number | null,
    translations: Record<string, string> = {},
  ) => ({
    id,
    url,
    websiteId,
    key: `page-${id}`,
    viewId: id * 10,
    groupIds: [],
    translations,
  });

  test('the URL matches case-insensitively with LIKE wildcards', () => {
    expect(
      matchPageInfo({ requestPath: '/SHOP', websiteId: 1, pages: [page(1, '/shop', 1)] })?.id,
    ).toBe(1);
    expect(
      matchPageInfo({ requestPath: '/sh%', websiteId: 1, pages: [page(1, '/shop', 1)] })?.id,
    ).toBe(1);
  });

  test('a website-specific page comes before a generic one (website_id asc, NULLs last)', () => {
    const pages = [page(1, '/x', null), page(2, '/x', 1)];
    expect(matchPageInfo({ requestPath: '/x', websiteId: 1, pages })?.id).toBe(2);
  });

  test('pages of another website are ignored', () => {
    expect(
      matchPageInfo({ requestPath: '/x', websiteId: 1, pages: [page(2, '/x', 2)] }),
    ).toBeNull();
  });

  test('a translated URL matches as a fallback', () => {
    const pages = [page(1, '/en-page', 1, { fr_FR: '/fr-page' })];
    expect(matchPageInfo({ requestPath: '/fr-page', websiteId: 1, pages })?.url).toBe('/en-page');
  });

  test('the page info carries the view and groups', () => {
    expect(matchPageInfo({ requestPath: '/x', websiteId: 1, pages: [page(3, '/x', 1)] })).toEqual({
      id: 3,
      url: '/x',
      websiteId: 1,
      viewId: 30,
      groupIds: [],
    });
  });
});

describe('shouldServePage (website_page.py:375-418)', () => {
  test('a designer sees any page of the website, even unpublished', () => {
    expect(
      shouldServePage({
        isDesigner: true,
        isVisible: false,
        pageWebsiteId: 3,
        pageViewId: 1,
        cachedTemplateId: 2,
      }),
    ).toBe(true);
    expect(
      shouldServePage({
        isDesigner: true,
        isVisible: false,
        pageWebsiteId: null,
        pageViewId: 1,
        cachedTemplateId: 2,
      }),
    ).toBe(false);
  });

  test('a visitor needs a visible page and a specific or most specific view', () => {
    expect(
      shouldServePage({
        isDesigner: false,
        isVisible: true,
        pageWebsiteId: null,
        pageViewId: 1,
        cachedTemplateId: 2,
      }),
    ).toBe(false);
    expect(
      shouldServePage({
        isDesigner: false,
        isVisible: true,
        pageWebsiteId: null,
        pageViewId: 2,
        cachedTemplateId: 2,
      }),
    ).toBe(true);
    expect(
      shouldServePage({
        isDesigner: false,
        isVisible: true,
        pageWebsiteId: 3,
        pageViewId: 1,
        cachedTemplateId: 2,
      }),
    ).toBe(true);
    expect(
      shouldServePage({
        isDesigner: false,
        isVisible: false,
        pageWebsiteId: 3,
        pageViewId: 1,
        cachedTemplateId: 2,
      }),
    ).toBe(false);
  });
});

describe('getUniqueKey (website.py:1497-1520)', () => {
  test('the website prefix is added unless present', () => {
    expect(getUniqueKey({ value: 'about', existingKeys: [] })).toBe('website.about');
    expect(getUniqueKey({ value: 'website.about', existingKeys: [] })).toBe('website.about');
    expect(getUniqueKey({ value: 'about', templateModule: 'blog', existingKeys: [] })).toBe(
      'blog.about',
    );
  });

  test('a counter is appended until the key is unique', () => {
    expect(
      getUniqueKey({ value: 'about', existingKeys: ['website.about', 'website.about-1'] }),
    ).toBe('website.about-2');
  });
});

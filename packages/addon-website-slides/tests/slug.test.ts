import { describe, expect, test } from 'bun:test';

import {
  channelWebsiteUrl,
  slideShareUrl,
  slideWebsiteUrl,
  slugRecord,
  slugifyOne,
  unslug,
  websiteSlug,
} from '../index';

// Odoo 20 sources: odoo/addons/base/models/ir_http.py:195-221,
// addons/http_routing/models/ir_http.py:59-81,
// addons/website/models/ir_http.py:46-53,
// addons/website_slides/models/slide_channel.py:434-439,
// slide_slide.py:533-538,585-591.

describe('slugifyOne (ir_http.py:195-214)', () => {
  test('words are lowercased and separated by single dashes', () => {
    expect(slugifyOne('Hello World!')).toBe('hello-world');
    expect(slugifyOne('a -- b')).toBe('a-b');
    expect(slugifyOne('--Edge--')).toBe('edge');
  });

  test('underscores are not word characters', () => {
    expect(slugifyOne('a_b')).toBe('a-b');
  });

  test('unicode letters are kept', () => {
    expect(slugifyOne('Café 你好')).toBe('café-你好');
  });

  test('a maximum length truncates the slug', () => {
    expect(slugifyOne('abcdef', 3)).toBe('abc');
  });
});

describe('slugRecord (http_routing ir_http.py:59-70)', () => {
  test('the id is appended to the slug', () => {
    expect(slugRecord('My Course', 7n)).toBe('my-course-7');
  });

  test('a name without slug falls back to the id', () => {
    expect(slugRecord('!!!', 7n)).toBe('7');
    expect(slugRecord(null, 7n)).toBe('7');
  });

  test('a missing id is an error', () => {
    expect(() => slugRecord('Name', 0n)).toThrow();
    expect(() => slugRecord('Name', null)).toThrow();
  });
});

describe('websiteSlug (website ir_http.py:46-53)', () => {
  test('the seo name wins when both id and seo name exist', () => {
    expect(websiteSlug({ id: 7n, seoName: 'SEO Name', displayName: 'Other' })).toBe('seo-name-7');
  });

  test('without seo name the display name is slugged', () => {
    expect(websiteSlug({ id: 7n, seoName: null, displayName: 'Other' })).toBe('other-7');
    expect(websiteSlug({ id: 7n, seoName: '', displayName: 'Other' })).toBe('other-7');
  });
});

describe('unslug (http_routing ir_http.py:72-81)', () => {
  test('a slug and id are split', () => {
    expect(unslug('/slides/my-course-7')).toEqual({ slug: 'my-course', id: 7 });
    expect(unslug('42')).toEqual({ slug: null, id: 42 });
    expect(unslug('-3')).toEqual({ slug: null, id: -3 });
  });

  test('a value without id is not a slug', () => {
    expect(unslug('abc')).toEqual({ slug: null, id: null });
  });
});

describe('website paths (slide_channel.py:434-439, slide_slide.py:533-538,585-591)', () => {
  test('a saved channel has a course path, a new one none', () => {
    expect(channelWebsiteUrl({ id: 1n, slug: 'course-1' })).toBe('/slides/course-1');
    expect(channelWebsiteUrl({ id: 0n, slug: 'course' })).toBeNull();
    expect(channelWebsiteUrl({ id: null, slug: 'course' })).toBeNull();
  });

  test('a saved slide has a slide path, a new one none', () => {
    expect(slideWebsiteUrl({ id: 2n, slug: 'lesson-2' })).toBe('/slides/slide/lesson-2');
    expect(slideWebsiteUrl({ id: 0n, slug: 'lesson' })).toBeNull();
  });

  test('the share URL is built from the base URL and the slide id', () => {
    expect(slideShareUrl({ id: 2n, baseUrl: 'https://example.com' })).toBe(
      'https://example.com/slides/slide/2/share',
    );
    expect(slideShareUrl({ id: null, baseUrl: 'https://example.com' })).toBeNull();
  });
});

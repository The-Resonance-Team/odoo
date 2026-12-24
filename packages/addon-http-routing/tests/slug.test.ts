// Ports of Odoo 20 addons/http_routing/models/ir_http.py slug tools.
// Expected values were produced by running Odoo's own _UNSLUG_RE and _slug
// code against the same inputs (see docs/diff/http_routing.md).
import { describe, expect, test } from 'bun:test';

import { planSlug, resolveModelId, UNSLUG_ROUTE_PATTERN, unslug, unslugUrl } from '../index';

describe('_unslug (ir_http.py:73-80)', () => {
  const cases: [string, { slug: string | null; id: number | null }][] = [
    ['my-super-blog-1', { slug: 'my-super-blog', id: 1 }],
    ['1', { slug: null, id: 1 }],
    ['-1', { slug: null, id: -1 }],
    ['a-1', { slug: 'a', id: 1 }],
    ['ab-12', { slug: 'ab', id: 12 }],
    ['abc-123', { slug: 'abc', id: 123 }],
    ['furn-0269-chaise-de-bureau-noire-17', { slug: 'furn-0269-chaise-de-bureau-noire', id: 17 }],
    ['a-b-3', { slug: 'a-b', id: 3 }],
    ['a--2', { slug: 'a', id: -2 }],
    ['page-2?x=1', { slug: 'page', id: 2 }],
    ['page-2#frag', { slug: 'page', id: 2 }],
    ['x-2/', { slug: 'x', id: 2 }],
    ['x-007', { slug: 'x', id: 7 }],
    // Python's re.match anchors at the start: no match past the first slash.
    ['foo/bar-2', { slug: null, id: null }],
    ['blog/x-0', { slug: null, id: null }],
    ['abc-12-def', { slug: null, id: null }],
    ['hello', { slug: null, id: null }],
    ['--2', { slug: null, id: null }],
    ['', { slug: null, id: null }],
    ['/', { slug: null, id: null }],
    // Python's $ also matches before one trailing newline.
    ['1\n', { slug: null, id: 1 }],
  ];

  for (const [value, expected] of cases) {
    test(JSON.stringify(value), () => {
      expect(unslug(value)).toEqual(expected);
    });
  }
});

describe('_unslug_url (ir_http.py:83-91)', () => {
  test('replaces the last component with its id', () => {
    expect(unslugUrl('blog/my-super-blog-1')).toBe('blog/1');
    expect(unslugUrl('/fr/shop/chaise-17')).toBe('/fr/shop/17');
    expect(unslugUrl('blog/x-007')).toBe('blog/7');
  });

  test('keeps the url when the id is falsy or missing', () => {
    expect(unslugUrl('blog/x-0')).toBe('blog/x-0');
    expect(unslugUrl('blog/x')).toBe('blog/x');
    expect(unslugUrl('')).toBe('');
    expect(unslugUrl('/')).toBe('/');
  });
});

describe('_slug (ir_http.py:59-70)', () => {
  const slugify = (value: string) => value.toLowerCase().trim().replace(/\s+/g, '-');

  test('slugname-id', () => {
    expect(planSlug(5, 'Hello World', slugify)).toEqual({ kind: 'slug', slug: 'hello-world-5' });
  });

  test('bare id when the name has no slug', () => {
    expect(planSlug(5, '', slugify)).toEqual({ kind: 'slug', slug: '5' });
    expect(planSlug(5, '!!!', () => '')).toEqual({ kind: 'slug', slug: '5' });
  });

  test('missing name is slugified as empty', () => {
    const seen: string[] = [];
    planSlug(7, null, (value) => {
      seen.push(value);
      return 'x';
    });
    expect(seen).toEqual(['']);
  });

  test('falsy identifier is an error', () => {
    expect(planSlug(0, 'name', slugify)).toEqual({
      kind: 'error',
      message: 'Cannot slug non-existent record 0',
    });
    expect(planSlug(null, 'name', slugify).kind).toBe('error');
  });
});

describe('ModelConverter (ir_http.py:34-46)', () => {
  test('negative ids fall back to their absolute value when missing', () => {
    expect(resolveModelId(5, true)).toBe(5);
    expect(resolveModelId(5, false)).toBe(5);
    expect(resolveModelId(-5, true)).toBe(-5);
    expect(resolveModelId(-5, false)).toBe(5);
  });

  test('the route pattern has no capture groups', () => {
    const match = new RegExp(UNSLUG_ROUTE_PATTERN).exec('blog/my-super-blog-1');
    expect(match).not.toBeNull();
    expect(match?.length).toBe(1);
  });
});

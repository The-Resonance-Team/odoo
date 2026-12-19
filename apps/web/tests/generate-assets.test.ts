import { describe, expect, test } from 'bun:test';

import {
  classifyBundle,
  expandAssetPath,
  globToRegExp,
  normalizeAssetPath,
  parseAssets,
} from '../build/assets';
import { resolveBundle, resolveBundles } from '../build/resolve-assets';

const FILES = [
  'web/static/lib/lib.js',
  'web/static/lib/vendor.css',
  'web/static/src/a.js',
  'web/static/src/b.js',
  'web/static/src/c.js',
  'web/static/src/model/m1.js',
  'web/static/src/model/skip.js',
  'web/static/src/style.scss',
];

const MANIFEST = `
{
    'name': 'Web',
    'description': """A docstring mentioning an 'assets' dict: it is not code.""",
    'assets': {
        # A comment with 'quotes' and a fake bundle:
        # 'web.fake': ['web/static/src/never.js'],
        'web.one': [
            'web/static/src/a.js',
            'web/static/src/model/**/*',
            ('remove', 'web/static/src/model/skip.js'),
            ('include', 'web.helpers'),
        ],
        'web.helpers': [
            '/web/static/lib/lib.js',
            'web/static/src/a.js',
        ],
        'web.readd': [
            'web/static/src/a.js',
            ('remove', 'web/static/src/a.js'),
            'web/static/src/b.js',
            'web/static/src/a.js',
        ],
        'web.ordered': [
            'web/static/src/b.js',
            ('after', 'web/static/src/b.js', 'web/static/src/c.js'),
            ('before', 'web/static/src/b.js', 'web/static/src/a.js'),
        ],
    },
}
`;

describe('parseAssets', () => {
  test('reads the assets dict in order and skips docstrings and comments', () => {
    const bundles = parseAssets(MANIFEST);
    expect([...bundles.keys()]).toEqual(['web.one', 'web.helpers', 'web.readd', 'web.ordered']);
    expect(bundles.get('web.one')).toEqual([
      'web/static/src/a.js',
      'web/static/src/model/**/*',
      { remove: 'web/static/src/model/skip.js' },
      { include: 'web.helpers' },
    ]);
  });

  test('rejects a manifest without an assets dict', () => {
    expect(() => parseAssets("{ 'name': 'Web' }")).toThrow('no assets block');
  });
});

describe('glob expansion', () => {
  test('normalizes Odoo asset paths', () => {
    expect(normalizeAssetPath('/web//static/src/a.js')).toBe('web/static/src/a.js');
  });

  test('matches like Python glob', () => {
    expect(FILES.filter((file) => globToRegExp('web/static/src/model/**/*').test(file))).toEqual([
      'web/static/src/model/m1.js',
      'web/static/src/model/skip.js',
    ]);
    expect(FILES.filter((file) => globToRegExp('web/static/src/*.js').test(file))).toEqual([
      'web/static/src/a.js',
      'web/static/src/b.js',
      'web/static/src/c.js',
    ]);
    expect(globToRegExp('web/a?b.scss').test('web/axb.scss')).toBe(true);
    expect(globToRegExp('web/a[bc].scss').test('web/ab.scss')).toBe(true);
    expect(globToRegExp('web/a[!bc].scss').test('web/ad.scss')).toBe(true);
  });

  test('expands a definition against the copied files', () => {
    expect(expandAssetPath('/web/static/src/a.js', FILES)).toEqual(['web/static/src/a.js']);
    expect(expandAssetPath('web/static/src/missing.js', FILES)).toEqual([]);
    expect(expandAssetPath('web/static/src/*.scss', FILES)).toEqual(['web/static/src/style.scss']);
  });
});

describe('resolveBundle', () => {
  const bundles = parseAssets(MANIFEST);

  test('expands includes in place, applies removes and dedupes first-copy-wins', () => {
    expect(resolveBundle('web.one', bundles, FILES)).toEqual([
      'web/static/src/a.js',
      'web/static/src/model/m1.js',
      'web/static/lib/lib.js',
    ]);
  });

  test('a removed file can be appended again, at its new position', () => {
    expect(resolveBundle('web.readd', bundles, FILES)).toEqual([
      'web/static/src/b.js',
      'web/static/src/a.js',
    ]);
  });

  test('target directives insert next to their target', () => {
    expect(resolveBundle('web.ordered', bundles, FILES)).toEqual([
      'web/static/src/a.js',
      'web/static/src/b.js',
      'web/static/src/c.js',
    ]);
  });

  test('resolves every bundle of the manifest', () => {
    const resolved = resolveBundles(bundles, FILES);
    expect([...resolved.keys()]).toEqual(['web.one', 'web.helpers', 'web.readd', 'web.ordered']);
  });

  test('rejects circular includes', () => {
    const circular = parseAssets(
      "{ 'assets': { 'a': [('include', 'b')], 'b': [('include', 'a')] } }",
    );
    expect(() => resolveBundle('a', circular, FILES)).toThrow(
      'circular asset bundle declaration: a > b > a',
    );
  });
});

describe('classifyBundle', () => {
  test('splits a bundle by extension and keeps the order', () => {
    const classified = classifyBundle([
      'web/static/lib/vendor.css',
      'web/static/src/a.js',
      'web/static/src/template.xml',
      'web/static/src/style.scss',
      'web/static/lib/font.woff2',
    ]);
    expect(classified.modules).toEqual(['web/a.js']);
    expect(classified.templates).toEqual(['web/template.xml']);
    expect(classified.styles).toEqual(['vendor/vendor.css', 'web/style.scss']);
    expect(classified.assets).toEqual(['vendor/font.woff2']);
  });

  test('hashes deterministically, per bundle', () => {
    const first = classifyBundle(['web/static/src/a.js']);
    const again = classifyBundle(['web/static/src/a.js']);
    const other = classifyBundle(['web/static/src/b.js']);
    expect(first.hash).toBe(again.hash);
    expect(first.hash).not.toBe(other.hash);
    expect(first.hash).toMatch(/^[0-9a-f]{16}$/);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  assetRecordName,
  assetXmlId,
  isWildcardGlob,
  manifestAssetValues,
  moduleAssetValues,
  normalizeAssetPath,
  processAssetCommand,
} from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:196-220 and
// odoo/addons/base/models/ir_asset.py:17-43 and 368-378.
describe('isWildcardGlob (ir_asset.py:40-43)', () => {
  test('detects *, [, ] and ?', () => {
    expect(isWildcardGlob('test_module/static/src/js/*')).toBe(true);
    expect(isWildcardGlob('file[14].js')).toBe(true);
    expect(isWildcardGlob('file].js')).toBe(true);
    expect(isWildcardGlob('file?.js')).toBe(true);
    expect(isWildcardGlob('/web/myfile.scss')).toBe(false);
  });
});

describe('processAssetCommand (ir_asset.py:368-378)', () => {
  test('a string is an append command without target', () => {
    expect(processAssetCommand('foo/bar.js')).toEqual({
      directive: 'append',
      target: null,
      path: 'foo/bar.js',
    });
  });

  test('target directives carry the target', () => {
    expect(processAssetCommand(['before', 'target', 'foo.js'])).toEqual({
      directive: 'before',
      target: 'target',
      path: 'foo.js',
    });
    expect(processAssetCommand(['after', 'target', 'foo.js']).directive).toBe('after');
    expect(processAssetCommand(['replace', 'target', 'foo.js']).directive).toBe('replace');
  });

  test('other directives have no target', () => {
    expect(processAssetCommand(['include', 'foo.js'])).toEqual({
      directive: 'include',
      target: null,
      path: 'foo.js',
    });
    expect(processAssetCommand(['prepend', 'foo.js'])).toEqual({
      directive: 'prepend',
      target: null,
      path: 'foo.js',
    });
  });
});

describe('asset values (ir_module.py:196-220)', () => {
  test('paths always start with a slash', () => {
    expect(normalizeAssetPath('foo/bar.js')).toBe('/foo/bar.js');
    expect(normalizeAssetPath('/foo/bar.js')).toBe('/foo/bar.js');
  });

  test('asset names and xmlids', () => {
    expect(assetRecordName('test_module', 'web.assets_backend', '/static/js/test.js')).toBe(
      'test_module.web.assets_backend./static/js/test.js',
    );
    // tests/test_import_module.py::test_import_and_update_module
    expect(assetXmlId('web.assets_backend', '/test_module/static/src/js/test.js')).toBe(
      'web_assets_backend_/test_module/static/src/js/test_js',
    );
  });

  test('a manifest command becomes an ir.asset value', () => {
    expect(
      moduleAssetValues('test_module', 'web.assets_backend', ['test_module/static/src/js/test.js']),
    ).toEqual([
      {
        name: 'test_module.web.assets_backend./test_module/static/src/js/test.js',
        directive: 'append',
        target: null,
        path: '/test_module/static/src/js/test.js',
        bundle: 'web.assets_backend',
      },
    ]);
  });

  test('wildcard paths raise the Odoo error (test_import_zip_wildcard_assets)', () => {
    expect(() =>
      moduleAssetValues('test_module', 'web.assets_backend', ['test_module/static/src/js/*']),
    ).toThrow(
      "The assets path in the manifest of imported module 'test_module' cannot contain glob wildcards (e.g., *, **).",
    );
  });

  test('every bundle of a manifest is processed', () => {
    expect(
      manifestAssetValues('test_module', {
        'web.assets_backend': ['test_module/static/src/js/a.js'],
        'web.assets_frontend': [['include', 'test_module/static/src/js/b.js']],
      }),
    ).toEqual([
      {
        name: 'test_module.web.assets_backend./test_module/static/src/js/a.js',
        directive: 'append',
        target: null,
        path: '/test_module/static/src/js/a.js',
        bundle: 'web.assets_backend',
      },
      {
        name: 'test_module.web.assets_frontend./test_module/static/src/js/b.js',
        directive: 'include',
        target: null,
        path: '/test_module/static/src/js/b.js',
        bundle: 'web.assets_frontend',
      },
    ]);
  });
});

import { describe, expect, test } from 'bun:test';

import {
  archiveModuleName,
  dataFilesToLoad,
  findManifestEntries,
  importableDataFiles,
  isSupportedDataFile,
  MANIFEST_NAMES,
  manifestDependencies,
  SUPPORTED_DATA_EXTENSIONS,
} from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:337-360 and
// odoo/modules/module.py:57.
describe('manifest discovery (ir_module.py:337-343)', () => {
  test('Odoo 20 only knows __manifest__.py', () => {
    expect(MANIFEST_NAMES).toEqual(['__manifest__.py']);
  });

  test('the module name is the first path segment', () => {
    expect(archiveModuleName('foo/static/src/js/test.js')).toBe('foo');
    expect(archiveModuleName('foo')).toBe('foo');
  });

  test('keeps only manifest files one folder deep, sorted by module', () => {
    const entries = [
      { filename: 'foo/__manifest__.py' },
      { filename: 'bar/__manifest__.py' },
      { filename: 'foo/data.xml' },
      { filename: 'foo/sub/__manifest__.py' },
      { filename: 'baz/__openerp__.py' },
    ];
    expect(findManifestEntries(entries)).toEqual([
      { moduleName: 'bar', filename: 'bar/__manifest__.py' },
      { moduleName: 'foo', filename: 'foo/__manifest__.py' },
    ]);
  });
});

describe('manifest data files (ir_module.py:345-351)', () => {
  test('reads data, init_xml and update_xml, and demo only on request', () => {
    const manifest = {
      name: 'foo',
      data: ['data.xml'],
      init_xml: ['init.xml'],
      update_xml: ['update.xml'],
      demo: ['demo.xml'],
    };
    expect(dataFilesToLoad(manifest)).toEqual(['data.xml', 'init.xml', 'update.xml']);
    expect(dataFilesToLoad(manifest, true)).toEqual([
      'data.xml',
      'init.xml',
      'update.xml',
      'demo.xml',
    ]);
  });

  test('only .xml, .csv and .sql are supported, case-insensitively', () => {
    expect(SUPPORTED_DATA_EXTENSIONS).toEqual(['.xml', '.csv', '.sql']);
    expect(isSupportedDataFile('data.xml')).toBe(true);
    expect(isSupportedDataFile('data.XML')).toBe(true);
    expect(isSupportedDataFile('res.partner.csv')).toBe(true);
    expect(isSupportedDataFile('data.sql')).toBe(true);
    expect(isSupportedDataFile('res.partner.xls')).toBe(false);
    expect(isSupportedDataFile('foo/.xml')).toBe(false);
  });

  test('filters the files to import', () => {
    const manifest = { name: 'foo', data: ['data.xml', 'res.partner.xls', 'data.csv'] };
    expect(importableDataFiles(manifest)).toEqual(['data.xml', 'data.csv']);
  });

  test('dependencies default to an empty list', () => {
    expect(manifestDependencies({ name: 'foo' })).toEqual([]);
    expect(manifestDependencies({ name: 'foo', depends: ['base', 'web'] })).toEqual([
      'base',
      'web',
    ]);
  });
});

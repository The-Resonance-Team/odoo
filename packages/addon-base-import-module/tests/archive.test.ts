import { describe, expect, test } from 'bun:test';

import {
  checkArchiveFileSizes,
  MAX_FILE_SIZE,
  missingManifestMessage,
  moduleDataFiles,
  moduleImportErrorMessage,
  modulesWithoutManifest,
  planArchiveImport,
  shouldExtractArchiveEntry,
} from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:326-393 and
// tests/test_import_module.py.
describe('archive size validation (ir_module.py:47, 333-335)', () => {
  test('the limit is 100 MiB per entry', () => {
    expect(MAX_FILE_SIZE).toBe(100 * 1024 * 1024);
  });

  test('an entry above the limit is rejected', () => {
    expect(() =>
      checkArchiveFileSizes([{ filename: 'foo/data.xml', fileSize: MAX_FILE_SIZE }]),
    ).not.toThrow();
    expect(() =>
      checkArchiveFileSizes([{ filename: 'foo/big.xml', fileSize: MAX_FILE_SIZE + 1 }]),
    ).toThrow("File 'foo/big.xml' exceed maximum allowed file size");
  });
});

describe('data file collection (ir_module.py:344-353)', () => {
  const manifest = {
    name: 'foo',
    data: ['data.xml', 'res.partner.csv', 'data.sql', 'res.partner.xls'],
    init_xml: ['init.csv'],
    update_xml: ['update.xml'],
    demo: ['demo.xml'],
  };

  test('prefixes supported files with the module name', () => {
    expect([...moduleDataFiles([manifest])]).toEqual([
      [
        'foo',
        ['foo/data.xml', 'foo/res.partner.csv', 'foo/data.sql', 'foo/init.csv', 'foo/update.xml'],
      ],
    ]);
  });

  test('includes demo files when importing demo data', () => {
    expect(moduleDataFiles([manifest], true).get('foo')).toContain('foo/demo.xml');
  });
});

describe('extraction selection (ir_module.py:373-382)', () => {
  const dataFiles = new Map([['foo', ['foo/data.xml']]]);

  test('extracts manifest data files, static files and i18n .po files', () => {
    expect(shouldExtractArchiveEntry('foo/data.xml', dataFiles)).toBe(true);
    expect(shouldExtractArchiveEntry('foo/static/css/style.css', dataFiles)).toBe(true);
    expect(shouldExtractArchiveEntry('foo/i18n/fr.po', dataFiles)).toBe(true);
  });

  test('rejects unsupported data files, other files and other modules', () => {
    expect(shouldExtractArchiveEntry('foo/res.partner.xls', dataFiles)).toBe(false);
    expect(shouldExtractArchiveEntry('foo/foo.py', dataFiles)).toBe(false);
    expect(shouldExtractArchiveEntry('foo/i18n/fr.txt', dataFiles)).toBe(false);
    expect(shouldExtractArchiveEntry('bar/data.xml', dataFiles)).toBe(false);
  });
});

describe('planArchiveImport (ir_module.py:337-393)', () => {
  test('mirrors test_import_zip_extract_only_useful', () => {
    const entries = [
      { filename: 'foo/__manifest__.py', fileSize: 1 },
      { filename: 'foo/data.xml', fileSize: 1 },
      { filename: 'foo/res.partner.xls', fileSize: 1 },
      { filename: 'foo/static/css/style.css', fileSize: 1 },
      { filename: 'foo/foo.py', fileSize: 1 },
    ];
    const plan = planArchiveImport(entries, [
      { name: 'foo', data: ['data.xml', 'res.partner.xls'] },
    ]);
    expect(plan.filesToExtract).toContain('foo/__manifest__.py');
    expect(plan.filesToExtract).toContain('foo/data.xml');
    expect(plan.filesToExtract).toContain('foo/static/css/style.css');
    expect(plan.filesToExtract).not.toContain('foo/res.partner.xls');
    expect(plan.filesToExtract).not.toContain('foo/foo.py');
  });

  test('orders modules by dependency (test_import_modules_with_dependencies)', () => {
    const entries = [
      { filename: 'baz/__manifest__.py', fileSize: 1 },
      { filename: 'foo/__manifest__.py', fileSize: 1 },
      { filename: 'bar/__manifest__.py', fileSize: 1 },
    ];
    const plan = planArchiveImport(entries, [
      { name: 'baz', depends: ['base', 'bar', 'foo'] },
      { name: 'foo', depends: ['base'] },
      { name: 'bar', depends: ['base', 'foo'] },
    ]);
    expect(plan.importOrder).toEqual(['foo', 'bar', 'baz']);
    expect(plan.missingManifestModules).toEqual([]);
  });

  test('reports a module whose manifest did not parse', () => {
    const entries = [
      { filename: 'bar/__manifest__.py', fileSize: 1 },
      { filename: 'foo/__manifest__.py', fileSize: 1 },
    ];
    const plan = planArchiveImport(entries, [{ name: 'foo' }]);
    expect(plan.importOrder).toEqual(['foo']);
    expect(plan.missingManifestModules).toEqual(['bar']);
    expect(missingManifestMessage(plan.missingManifestModules)).toBe(
      "No manifest found in 'bar'. Can't import the zip file.",
    );
  });

  test('modulesWithoutManifest sorts the unlisted directories', () => {
    expect(modulesWithoutManifest(['b', 'a', 'a'], ['a'])).toEqual(['b']);
  });

  test('wraps an import failure with the module name', () => {
    expect(moduleImportErrorMessage('foo', 'boom')).toBe(
      "Error while importing module 'foo'.\n\n boom \n\n",
    );
  });
});

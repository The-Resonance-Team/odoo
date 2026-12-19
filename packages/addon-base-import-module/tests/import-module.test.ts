import { describe, expect, test } from 'bun:test';

import {
  checkImportModuleAccess,
  checkNewModuleInstallable,
  dataFileLoadEntries,
  fileNoupdate,
  kindOfFiles,
  moduleIconPath,
  moduleIconUrl,
  moduleImportMode,
  moduleImportValues,
  STUDIO_REQUIRED_MESSAGE,
  unknownDependencies,
  unknownDependenciesMessage,
  unmetDependencies,
} from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:108-324.
describe('import mode (ir_module.py:262-271)', () => {
  test('an existing module is updated unless forced', () => {
    expect(moduleImportMode(true, false)).toBe('update');
    expect(moduleImportMode(true, true)).toBe('init');
  });

  test('a new module is always initialised', () => {
    expect(moduleImportMode(false, false)).toBe('init');
    expect(moduleImportMode(false, true)).toBe('init');
  });
});

describe('dependency checks (ir_module.py:236-250)', () => {
  test('unmet dependencies are the unique depends not installed', () => {
    expect(unmetDependencies(['base', 'web', 'web'], ['base'])).toEqual(['web']);
    expect(unmetDependencies(['base'], ['base', 'web'])).toEqual([]);
  });

  test('unknown dependencies are the unmet ones not known', () => {
    expect(unknownDependencies(['bar', 'baz'], ['base'])).toEqual(['bar', 'baz']);
    expect(unknownDependencies(['bar', 'web'], ['web'])).toEqual(['bar']);
  });

  test('the error text matches Odoo', () => {
    expect(unknownDependenciesMessage(['bar', 'baz'])).toBe(
      'Unknown module dependencies:\n - bar\n - baz',
    );
  });

  test('Studio customizations need the Studio app', () => {
    expect(STUDIO_REQUIRED_MESSAGE).toBe('Studio customizations require the Odoo Studio app.');
  });
});

describe('module creation (ir_module.py:272)', () => {
  test('a new module must be installable', () => {
    expect(() => checkNewModuleInstallable({ name: 'foo' })).not.toThrow();
    expect(() => checkNewModuleInstallable({ name: 'foo', installable: true })).not.toThrow();
    expect(() => checkNewModuleInstallable({ name: 'foo', installable: false })).toThrow(
      'Module not installable',
    );
  });
});

describe('data file loading (ir_module.py:277-286)', () => {
  test('data and init_xml load, demo only on request', () => {
    expect(kindOfFiles()).toEqual(['data', 'init_xml']);
    expect(kindOfFiles(true)).toEqual(['data', 'init_xml', 'demo']);
  });

  test('update_xml is extracted but never loaded', () => {
    const manifest = {
      name: 'foo',
      data: ['a.xml', 'b.csv'],
      init_xml: ['c.sql'],
      update_xml: ['d.xml'],
      demo: ['e.xml'],
    };
    expect(dataFileLoadEntries(manifest)).toEqual([
      { kind: 'data', filename: 'a.xml' },
      { kind: 'data', filename: 'b.csv' },
      { kind: 'init_xml', filename: 'c.sql' },
    ]);
    expect(dataFileLoadEntries(manifest, true)).toContainEqual({
      kind: 'demo',
      filename: 'e.xml',
    });
  });

  test('csv files in init_xml are loaded with noupdate', () => {
    expect(fileNoupdate('init_xml', 'res.partner.csv')).toBe(true);
    expect(fileNoupdate('init_xml', 'res.partner.CSV')).toBe(true);
    expect(fileNoupdate('data', 'res.partner.csv')).toBe(false);
    expect(fileNoupdate('init_xml', 'data.xml')).toBe(false);
  });
});

describe('module values (ir_module.py:226-235)', () => {
  test('the icon defaults to static/description/icon.png', () => {
    expect(moduleIconPath('foo')).toBe('foo/static/description/icon.png');
    expect(moduleIconPath('foo', 'foo/static/description/other.png')).toBe(
      'foo/static/description/other.png',
    );
    expect(moduleIconUrl('foo')).toBe('/foo/static/description/icon.png');
  });

  test('latest version, industries type and demo flag', () => {
    expect(moduleImportValues({ name: 'foo', version: '1.0' }, { series: '20.0' })).toEqual({
      latestVersion: '20.0.1.0',
    });
    expect(
      moduleImportValues(
        { name: 'foo', version: '1.0' },
        { series: '20.0', dataModule: true, withDemo: true },
      ),
    ).toEqual({ latestVersion: '20.0.1.0', moduleType: 'industries', demo: true });
  });
});

describe('import access (ir_module.py:326-328)', () => {
  test('only administrators import data modules', () => {
    expect(() => checkImportModuleAccess(true)).not.toThrow();
    expect(() => checkImportModuleAccess(false)).toThrow(
      'Only administrators can install data modules.',
    );
  });
});

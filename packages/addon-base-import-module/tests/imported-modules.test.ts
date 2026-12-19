import { describe, expect, test } from 'bun:test';

import {
  importedModuleNames,
  installedVersionPlan,
  modulesToDeleteOnUninstall,
  modulesToLoadDomain,
  splitImportedModules,
} from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:49-57,
// 89-94 and 395-411, and models/ir_http.py:14-22.
describe('importedModuleNames (ir_module.py:49-52)', () => {
  test('keeps installed imported modules once, in order', () => {
    expect(
      importedModuleNames([
        { name: 'b', imported: true, state: 'installed' },
        { name: 'a', imported: false, state: 'installed' },
        { name: 'b', imported: true, state: 'installed' },
        { name: 'c', imported: true, state: 'uninstalled' },
        { name: 'd', imported: true, state: 'to install' },
      ]),
    ).toEqual(['b']);
  });
});

describe('modulesToLoadDomain (ir_module.py:54-57)', () => {
  test('excludes imported modules from the regular loading domain', () => {
    expect(modulesToLoadDomain()).toEqual([['imported', '=', false]]);
    expect(modulesToLoadDomain([['name', '=', 'x']])).toEqual([
      ['name', '=', 'x'],
      ['imported', '=', false],
    ]);
  });
});

describe('splitImportedModules (ir_http.py:14-22)', () => {
  test('splits modules into non-imported then imported, keeping order', () => {
    expect(splitImportedModules(['web', 'bar', 'base', 'foo'], ['bar', 'foo'])).toEqual({
      nonImported: ['web', 'base'],
      imported: ['bar', 'foo'],
    });
  });

  test('an empty imported set sends everything to super', () => {
    expect(splitImportedModules(['web', 'base'], [])).toEqual({
      nonImported: ['web', 'base'],
      imported: [],
    });
  });
});

describe('modulesToDeleteOnUninstall (ir_module.py:395-411)', () => {
  test('imported modules are deleted, regular ones are kept', () => {
    expect(
      modulesToDeleteOnUninstall([
        { name: 'foo', imported: true },
        { name: 'sale', imported: false },
        { name: 'bar', imported: true },
      ]),
    ).toEqual(['foo', 'bar']);
  });
});

describe('installedVersionPlan (ir_module.py:89-94)', () => {
  test('imported modules with a latest version copy it', () => {
    expect(
      installedVersionPlan([
        { id: 1, imported: true, latestVersion: '20.0.1.0' },
        { id: 2, imported: false, latestVersion: '20.0.2.0' },
        { id: 3, imported: true, latestVersion: '' },
        { id: 4, imported: true },
      ]),
    ).toEqual({
      updates: [{ id: 1, version: '20.0.1.0' }],
      remainingIds: [2, 3, 4],
    });
  });
});

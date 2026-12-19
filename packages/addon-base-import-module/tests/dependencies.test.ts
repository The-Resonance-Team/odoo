import { describe, expect, test } from 'bun:test';

import { missingDependenciesSummary, resolveMissingDependencies } from '../index';

// Odoo 20 source: addons/base_import_module/models/ir_module.py:566-615 and
// tests/test_import_module.py.
describe('resolveMissingDependencies (ir_module.py:588-615)', () => {
  test('no manifests resolve nothing', () => {
    expect(resolveMissingDependencies([], ['base'], ['base'])).toEqual({
      toInstall: [],
      notFound: [],
    });
  });

  test('known unmet dependencies are installed', () => {
    expect(
      resolveMissingDependencies([{ name: 'foo', depends: ['web'] }], ['base'], ['base', 'web']),
    ).toEqual({ toInstall: ['web'], notFound: [] });
  });

  test('unknown dependencies are reported (test_import_wrong_dependencies)', () => {
    expect(
      resolveMissingDependencies(
        [{ name: 'foo', depends: ['base', 'bar', 'baz'] }],
        ['base'],
        ['base'],
      ),
    ).toEqual({ toInstall: [], notFound: ['bar', 'baz'] });
  });

  test('dependencies shipped in the archive are not missing (test_import_modules_with_dependencies)', () => {
    expect(
      resolveMissingDependencies(
        [
          { name: 'baz', depends: ['base', 'bar', 'foo'] },
          { name: 'foo', depends: ['base'] },
          { name: 'bar', depends: ['base', 'foo'] },
        ],
        ['base'],
        ['base'],
      ),
    ).toEqual({ toInstall: [], notFound: [] });
  });

  test('installed dependencies are not missing', () => {
    expect(
      resolveMissingDependencies([{ name: 'foo', depends: ['base'] }], ['base'], ['base']),
    ).toEqual({ toInstall: [], notFound: [] });
  });

  test('toInstall follows the known module order', () => {
    expect(
      resolveMissingDependencies(
        [{ name: 'foo', depends: ['sale', 'web'] }],
        ['base'],
        ['base', 'web', 'sale'],
      ),
    ).toEqual({ toInstall: ['web', 'sale'], notFound: [] });
  });

  test('notFound keeps the first-seen order', () => {
    expect(
      resolveMissingDependencies(
        [
          { name: 'foo', depends: ['z', 'a'] },
          { name: 'bar', depends: ['a', 'y'] },
        ],
        [],
        [],
      ),
    ).toEqual({ toInstall: [], notFound: ['z', 'a', 'y'] });
  });
});

describe('missingDependenciesSummary (ir_module.py:566-586)', () => {
  test('lists the unavailable modules', () => {
    expect(missingDependenciesSummary(['bar', 'baz'])).toEqual({
      description:
        "The installation of the data module would fail as the following dependencies can't be found in the addons-path:\n" +
        '- bar\n' +
        '- baz\n' +
        '\nYou may need the Enterprise version to install the data module. Please visit https://www.odoo.com/pricing-plan for more information.\n' +
        'If you need Website themes, it can be downloaded from https://github.com/odoo/design-themes.\n',
      unavailableModules: ['bar', 'baz'],
    });
  });

  test('offers demo data when everything is available', () => {
    expect(missingDependenciesSummary([])).toEqual({
      description:
        "Load demo data to test the industry's features with sample records. Do not load them if this is your production database.",
      unavailableModules: [],
    });
  });
});

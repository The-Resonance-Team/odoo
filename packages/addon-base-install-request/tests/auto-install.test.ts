import { describe, expect, test } from 'bun:test';

import { autoInstallDomain, PRODUCTIVITY_APP_NAMES, selectAutoInstallModules } from '../index';

// Odoo 20 source: odoo-old/addons/base_install_request/__init__.py:10-21.

describe('selectAutoInstallModules', () => {
  const modules = [
    { name: 'hr', state: 'uninstalled' },
    { name: 'project', state: 'installed' },
    { name: 'mass_mailing', state: 'uninstalled' },
    { name: 'sale', state: 'uninstalled' },
    { name: 'knowledge', state: 'uninstalled' },
  ];

  test('keeps uninstalled productivity apps when the config is on', () => {
    expect(selectAutoInstallModules(true, modules)).toEqual([
      { name: 'hr', state: 'uninstalled' },
      { name: 'mass_mailing', state: 'uninstalled' },
      { name: 'knowledge', state: 'uninstalled' },
    ]);
  });

  test('does nothing when the config is off', () => {
    expect(selectAutoInstallModules(false, modules)).toEqual([]);
  });
});

test('PRODUCTIVITY_APP_NAMES lists the eight apps in Odoo order', () => {
  expect(PRODUCTIVITY_APP_NAMES).toEqual([
    'hr',
    'mass_mailing',
    'project',
    'survey',
    'appointment',
    'knowledge',
    'planning',
    'sign',
  ]);
});

test('autoInstallDomain filters productivity app names by uninstalled state', () => {
  expect(autoInstallDomain()).toEqual([
    ['name', 'in', [...PRODUCTIVITY_APP_NAMES]],
    ['state', '=', 'uninstalled'],
  ]);
});

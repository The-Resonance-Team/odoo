import { describe, expect, test } from 'bun:test';

import { importModuleUrlAction, moduleOpenAction } from '../index';

// Odoo 20 source:
// addons/base_import_module/models/base_import_module.py:16-40.
describe('module actions (base_import_module.py:16-40)', () => {
  test('an import redirects to /odoo', () => {
    expect(importModuleUrlAction()).toEqual({
      type: 'ir.actions.act_url',
      target: 'self',
      url: '/odoo',
    });
  });

  test('the modules action filters on the context names', () => {
    expect(moduleOpenAction(['foo', 'bar'])).toEqual({
      domain: [['name', 'in', ['foo', 'bar']]],
      name: 'Modules',
      view_mode: 'list,form',
      res_model: 'ir.module.module',
      view_id: false,
      type: 'ir.actions.act_window',
    });
  });
});

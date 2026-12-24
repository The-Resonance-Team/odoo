import { describe, expect, test } from 'bun:test';

import { buildInstallRequestAction, isInstallRequestVisible } from '../index';

// Odoo 20 source: odoo-old/addons/base_install_request/models/ir_module_module.py:10-19
// and views/ir_module_module_views.xml:9.

describe('buildInstallRequestAction', () => {
  test('opens the request wizard pre-filled with the module', () => {
    expect(buildInstallRequestAction({ id: 7, shortdesc: 'CRM' })).toEqual({
      type: 'ir.actions.act_window',
      target: 'new',
      name: 'Activation Request for CRM',
      viewMode: 'form',
      resModel: 'base.module.install.request',
      context: { default_module_id: 7 },
    });
  });
});

describe('isInstallRequestVisible', () => {
  test('an uninstalled module is requestable by a non-settings user', () => {
    expect(
      isInstallRequestVisible({ state: 'uninstalled', toBuy: false, isSystemUser: false }),
    ).toBe(true);
  });

  test('installed, purchasable and settings-user cases hide the button', () => {
    expect(isInstallRequestVisible({ state: 'installed', toBuy: false, isSystemUser: false })).toBe(
      false,
    );
    expect(
      isInstallRequestVisible({ state: 'uninstalled', toBuy: true, isSystemUser: false }),
    ).toBe(false);
    expect(
      isInstallRequestVisible({ state: 'uninstalled', toBuy: false, isSystemUser: true }),
    ).toBe(false);
  });
});

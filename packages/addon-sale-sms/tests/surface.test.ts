import { describe, expect, test } from 'bun:test';

import * as saleSms from '../index';

// Odoo 20 source: odoo-old/addons/sale_sms at commit 67611077d3ee has only
// __init__.py (empty), __manifest__.py, i18n and security/ir.access.csv. It
// defines no model, method or field; the manifest (`depends: ['sale', 'sms']`,
// `auto_install: True`) and the access rules are not pure behavior. This test
// pins the empty surface so no unported behavior can hide behind it.

describe('addon-sale-sms port surface', () => {
  test('the entry point exports nothing', () => {
    expect(Object.keys(saleSms)).toEqual([]);
  });
});

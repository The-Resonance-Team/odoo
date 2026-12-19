import { describe, expect, test } from 'bun:test';

import { backendRootMenuIds } from '../index';

// Odoo 20 source: odoo-old/addons/contacts/models/res_partner.py
// _get_backend_root_menu_ids :9-10. `env.ref('contacts.menu_contacts').id` is
// injected by the caller; the addon has no Odoo unit test for this override.

describe('backendRootMenuIds', () => {
  test('the contacts menu id is appended to an empty list', () => {
    expect(backendRootMenuIds([], 42n)).toEqual([42n]);
  });

  test('the contacts menu id comes after the super() ids', () => {
    expect(backendRootMenuIds([7n, 3n], 42n)).toEqual([7n, 3n, 42n]);
  });

  test('duplicate base ids are preserved', () => {
    expect(backendRootMenuIds([7n, 7n], 42n)).toEqual([7n, 7n, 42n]);
  });

  test('the input list is not mutated', () => {
    const baseIds = [7n];
    backendRootMenuIds(baseIds, 42n);
    expect(baseIds).toEqual([7n]);
  });
});

import { expect, test } from 'bun:test';

import { formatProjectCreateResult } from '../index';

// Odoo 20 source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   project_create :189-192. The create is storage-backed; only the response
//   field list is pure.

test('formatProjectCreateResult keeps the id and name field list (:189-192)', () => {
  expect(formatProjectCreateResult({ id: 3n, name: 'New Project' })).toEqual({
    id: 3n,
    name: 'New Project',
  });
});

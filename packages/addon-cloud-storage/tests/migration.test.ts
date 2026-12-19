import { describe, expect, test } from 'bun:test';

import { formatCloudStorageMigrationError, planMigrateRemoteToLocal } from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage/models/ir_attachment.py
//   _migrate_remote_to_local :66-83
// There is no Odoo unit test for the migration; the expected values are read
// from the source.

describe('planMigrateRemoteToLocal', () => {
  test('a non-cloud attachment delegates to the super migration', () => {
    // :67-68
    expect(
      planMigrateRemoteToLocal({
        type: 'binary',
        attachmentId: 7,
        responseStatus: 200,
        responseReason: 'OK',
      }),
    ).toEqual({ kind: 'super' });
  });

  test('a 200 response becomes a binary attachment without URL', () => {
    // :79-83
    expect(
      planMigrateRemoteToLocal({
        type: 'cloud_storage',
        attachmentId: 7,
        responseStatus: 200,
        responseReason: 'OK',
      }),
    ).toEqual({ kind: 'migrate', values: { type: 'binary', url: false } });
  });

  test('a non-200 response is a validation error with the status and reason', () => {
    // :72-76
    expect(
      planMigrateRemoteToLocal({
        type: 'cloud_storage',
        attachmentId: 7,
        responseStatus: 204,
        responseReason: 'No Content',
      }),
    ).toEqual({ kind: 'validation-error', attachmentId: 7, code: 204, reason: 'No Content' });
  });
});

describe('formatCloudStorageMigrationError', () => {
  test('uses the Odoo message', () => {
    // :73-76 "Failed to download attachment (%(id)s) from cloud: %(code)s - %(reason)s"
    expect(
      formatCloudStorageMigrationError({ attachmentId: 7, code: 204, reason: 'No Content' }),
    ).toBe('Failed to download attachment (7) from cloud: 204 - No Content');
  });
});

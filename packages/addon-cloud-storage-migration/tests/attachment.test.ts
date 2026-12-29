import { describe, expect, test } from 'bun:test';

import { checkUploadStatus, getMigrationWriteValues, validateAttachmentMigration } from '../index';

// Odoo 20 source: odoo-old/addons/cloud_storage_migration/models/ir_attachment.py
//   _migrate_local_to_cloud_storage :24-44

describe('validateAttachmentMigration', () => {
  test('a binary attachment with a stored file can migrate', () => {
    expect(
      validateAttachmentMigration({ id: 3, type: 'binary', storeFname: 'ab/cdef' }),
    ).toBeNull();
  });

  test('a non-binary attachment is refused', () => {
    expect(validateAttachmentMigration({ id: 3, type: 'url', storeFname: 'ab/cdef' })).toEqual({
      code: 'not-binary',
      attachmentId: 3,
    });
  });

  test('a binary attachment without a stored file is refused', () => {
    expect(validateAttachmentMigration({ id: 4, type: 'binary', storeFname: null })).toEqual({
      code: 'not-stored',
      attachmentId: 4,
    });
  });

  test('the type is checked before the stored file', () => {
    expect(validateAttachmentMigration({ id: 5, type: 'url', storeFname: null })?.code).toBe(
      'not-binary',
    );
  });
});

describe('getMigrationWriteValues', () => {
  test('becomes a cloud storage attachment keeping the mimetype', () => {
    expect(getMigrationWriteValues('image/png')).toEqual({
      type: 'cloud_storage',
      mimetype: 'image/png',
      raw: false,
    });
  });

  test('an unset mimetype stays null', () => {
    expect(getMigrationWriteValues(null).mimetype).toBeNull();
  });
});

describe('checkUploadStatus', () => {
  test('the expected status is a success', () => {
    expect(
      checkUploadStatus({ attachmentId: 7, expectedStatus: 200, actualStatus: 200 }),
    ).toBeNull();
  });

  test('another status is a failure carrying the code', () => {
    expect(checkUploadStatus({ attachmentId: 7, expectedStatus: 200, actualStatus: 503 })).toEqual({
      code: 'upload-failed',
      attachmentId: 7,
      status: 503,
    });
  });
});

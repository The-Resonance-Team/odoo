// Pure decisions of the ir.attachment migration.
// Source: odoo-old/addons/cloud_storage_migration/models/ir_attachment.py
//   _migrate_local_to_cloud_storage :24-44
// Reading the stored file, generating the cloud URL/upload info, the HTTP
// upload and the final ORM write stay in the caller.

export type AttachmentMigrationErrorCode = 'not-binary' | 'not-stored' | 'upload-failed';

/** A ValidationError's decision, as data: the caller raises and translates. */
export interface AttachmentMigrationError {
  readonly code: AttachmentMigrationErrorCode;
  readonly attachmentId: number;
  /** The HTTP status for `upload-failed`. */
  readonly status?: number;
}

export interface AttachmentMigrationInput {
  readonly id: number;
  /** `ir.attachment.type`. */
  readonly type: string;
  /** `ir.attachment.store_fname`, null when unset. */
  readonly storeFname: string | null;
}

/**
 * `_migrate_local_to_cloud_storage` (:26-29): only a binary attachment with
 * a stored file name can be migrated. The type is checked first.
 */
export function validateAttachmentMigration(
  input: AttachmentMigrationInput,
): AttachmentMigrationError | null {
  if (input.type !== 'binary') {
    return { code: 'not-binary', attachmentId: input.id };
  }
  if (!input.storeFname) {
    return { code: 'not-stored', attachmentId: input.id };
  }
  return null;
}

/** The write after a successful upload. */
export interface AttachmentMigrationWriteValues {
  readonly type: 'cloud_storage';
  readonly mimetype: string | null;
  readonly raw: false;
}

/**
 * `_migrate_local_to_cloud_storage` (:40-44): the attachment becomes a cloud
 * storage attachment, keeps its mimetype and clears `raw`.
 */
export function getMigrationWriteValues(mimetype: string | null): AttachmentMigrationWriteValues {
  return { type: 'cloud_storage', mimetype, raw: false };
}

export interface UploadStatusInput {
  readonly attachmentId: number;
  /** `upload_info['response_status']` from the provider. */
  readonly expectedStatus: number;
  /** The response status of the upload request. */
  readonly actualStatus: number;
}

/**
 * `_migrate_local_to_cloud_storage` (:38-39): the upload must answer with
 * the status the provider expects.
 */
export function checkUploadStatus(input: UploadStatusInput): AttachmentMigrationError | null {
  if (input.actualStatus === input.expectedStatus) {
    return null;
  }
  return { code: 'upload-failed', attachmentId: input.attachmentId, status: input.actualStatus };
}

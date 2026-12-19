// Pure port of the cloud storage attachment migration decision.
// Source: odoo-old/addons/cloud_storage/models/ir_attachment.py
//   _migrate_remote_to_local :66-83
// The HTTP download, the response object, the logger line and the ORM write
// stay in the caller.

/** The values `_migrate_remote_to_local` writes back (ir_attachment.py:79-83). */
export interface MigratedAttachmentValues {
  readonly type: 'binary';
  readonly url: false;
}

/**
 * `_migrate_remote_to_local` (ir_attachment.py:66-83): a non-cloud attachment
 * delegates to the super migration (`super`); a cloud attachment whose
 * download response is not 200 raises a ValidationError carrying the
 * attachment id, the status code and the reason; a 200 response becomes a
 * binary attachment with no URL.
 *
 * Odoo calls `raise_for_status()` first (:71), so an HTTP error response is
 * raised by the caller before this decision and the validation branch covers
 * the remaining non-200 statuses. The raw content written by the successful
 * branch is the caller's too.
 */
export type MigrateRemoteToLocalPlan =
  | { readonly kind: 'super' }
  | {
      readonly kind: 'validation-error';
      readonly attachmentId: number;
      readonly code: number;
      readonly reason: string;
    }
  | { readonly kind: 'migrate'; readonly values: MigratedAttachmentValues };

export function planMigrateRemoteToLocal(input: {
  readonly type: string;
  readonly attachmentId: number;
  readonly responseStatus: number;
  readonly responseReason: string;
}): MigrateRemoteToLocalPlan {
  if (input.type !== 'cloud_storage') {
    return { kind: 'super' };
  }
  if (input.responseStatus !== 200) {
    return {
      kind: 'validation-error',
      attachmentId: input.attachmentId,
      code: input.responseStatus,
      reason: input.responseReason,
    };
  }
  return { kind: 'migrate', values: { type: 'binary', url: false } };
}

/**
 * The English ValidationError text of `_migrate_remote_to_local`
 * (ir_attachment.py:73-76); the caller translates it.
 */
export function formatCloudStorageMigrationError(input: {
  readonly attachmentId: number;
  readonly code: number;
  readonly reason: string;
}): string {
  return `Failed to download attachment (${input.attachmentId}) from cloud: ${input.code} - ${input.reason}`;
}

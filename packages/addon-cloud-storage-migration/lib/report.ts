// Pure ports of cloud.storage.migration.report.
// Source: odoo-old/addons/cloud_storage_migration/models/cloud_storage_migration_report.py
//   _compute_res_model_name   :68-73
//   _compute_has_attachment_rel :75-80
//   get_progress              :94-98
// The SQL view (`init`, :30-66), the ORM computes and the ir.config_parameter
// reads stay in the caller.

/**
 * `_compute_res_model_name` (:68-73): `"<model name> (<model>)"`, with
 * "unknown" when ir.model has no name for it.
 */
export function computeResModelName(
  resModel: string,
  modelNames: ReadonlyMap<string, string>,
): string {
  return `${modelNames.get(resModel) ?? 'unknown'} (${resModel})`;
}

/** The ir.attachment-relevant metadata of one ORM field. */
export interface AttachmentRelationField {
  /** `field.relational`. */
  readonly relational: boolean;
  /** `field.comodel_name`, null for non-relational fields. */
  readonly comodelName: string | null;
}

/**
 * `_compute_has_attachment_rel` (:75-80): the model has a relational field
 * whose comodel is ir.attachment. An absent model (unknown res_model) has no
 * fields, so it is false as in Odoo's `model_cls and any(...)`.
 */
export function hasAttachmentRelation(fields: Iterable<AttachmentRelationField>): boolean {
  for (const field of fields) {
    if (field.relational && field.comodelName === 'ir.attachment') {
      return true;
    }
  }
  return false;
}

/**
 * `get_progress` (:94-98): min * 100 // max(max, min), where the maximum falls
 * back to 1 and the minimum to 0. Attachment ids are non-negative, so the
 * Python floor division is a plain floor.
 */
export function computeMigrationProgress(
  minAttachmentId: number | null | undefined,
  maxAttachmentId: number | null | undefined,
): number {
  const maximum = maxAttachmentId || 1;
  const minimum = minAttachmentId || 0;
  return Math.floor((minimum * 100) / Math.max(maximum, minimum));
}

// Pure port of the mail_tracking extension of ir.model.fields.
// Source: odoo-old/addons/mail_tracking/models/ir_model_fields.py
//   _unlink_tracking :11-35
// The search, the groupby over recordsets, the concat and the write stay in
// the caller; this module only plans the field_info writes.

export interface TrackingFieldDefinition {
  readonly id: number;
  readonly name: string;
  /** ir.model.fields.field_description. */
  readonly description: string;
  /** ir.model.fields.ttype. */
  readonly type: string;
  /** ir.model.fields.model_id.model. */
  readonly model: string;
  /** ir.model.fields.tracking. */
  readonly tracking: boolean;
}

export interface TrackingValueRecord {
  readonly id: number;
  /** mail.tracking.value.field_id id. */
  readonly fieldId: number;
}

export interface TrackingFieldInfo {
  readonly desc: string;
  readonly name: string;
  readonly sequence: number | null;
  readonly type: string;
}

export interface TrackingFieldInfoWrite {
  readonly trackingValueIds: readonly number[];
  readonly fieldInfo: TrackingFieldInfo;
}

export interface FieldUnlinkTrackingInput {
  /** The ir.model.fields being unlinked. */
  readonly fields: readonly TrackingFieldDefinition[];
  /** The mail.tracking.value rows found for field_id in the tracked ids. */
  readonly trackingValues: readonly TrackingValueRecord[];
  /** Model names present in env; a deleted model is skipped. */
  readonly availableModels: readonly string[];
  /**
   * env[model].fields_get([name], {'tracking'}) per model and field name.
   * A missing model or field name is the empty dict.
   */
  readonly fieldsGet: Readonly<
    Record<string, Readonly<Record<string, { readonly trackingSequence?: number | null }>>>
  >;
}

/**
 * _unlink_tracking (ir_model_fields.py:11-35): for each tracked field being
 * unlinked, every tracking value linked to it keeps the removed field's
 * description, name, sequence and type in field_info. The sequence is
 * fields_get([name], {'tracking'})[name]['tracking_sequence'], defaulting to
 * 100; a group whose model is already deleted is skipped. One write per field,
 * in first-seen field order, with the tracking values in input order.
 */
export function planFieldUnlinkTracking(
  input: FieldUnlinkTrackingInput,
): readonly TrackingFieldInfoWrite[] {
  const trackedFields = input.fields.filter((field) => field.tracking);
  if (trackedFields.length === 0) {
    return [];
  }
  const trackedIds = new Set(trackedFields.map((field) => field.id));
  const trackingValueIdsByField = new Map<number, number[]>();
  for (const trackingValue of input.trackingValues) {
    if (!trackedIds.has(trackingValue.fieldId)) {
      continue;
    }
    const ids = trackingValueIdsByField.get(trackingValue.fieldId);
    if (ids) {
      ids.push(trackingValue.id);
    } else {
      trackingValueIdsByField.set(trackingValue.fieldId, [trackingValue.id]);
    }
  }
  const fieldsById = new Map(trackedFields.map((field) => [field.id, field]));
  const availableModels = new Set(input.availableModels);
  const writes: TrackingFieldInfoWrite[] = [];
  for (const [fieldId, trackingValueIds] of trackingValueIdsByField) {
    const field = fieldsById.get(fieldId);
    if (!field || !availableModels.has(field.model)) {
      continue;
    }
    const fieldsGetInfo = input.fieldsGet[field.model]?.[field.name];
    const sequence =
      fieldsGetInfo && 'trackingSequence' in fieldsGetInfo
        ? (fieldsGetInfo.trackingSequence ?? null)
        : 100;
    writes.push({
      trackingValueIds,
      fieldInfo: {
        desc: field.description,
        name: field.name,
        sequence,
        type: field.type,
      },
    });
  }
  return writes;
}

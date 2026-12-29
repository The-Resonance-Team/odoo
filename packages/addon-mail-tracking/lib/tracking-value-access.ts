// Pure ports of the mail.tracking.value access filters.
// Source: odoo-old/addons/mail_tracking/models/mail_tracking_value.py
//   _filter_has_field_access :29-44
//   _filter_free_field_access :46-56
// The recordset filtering, the env lookups and the sudo() stay in the caller.

export interface TrackingFieldRef {
  readonly model: string;
  readonly name: string;
}

export interface TrackingFieldAccessValues {
  /** mail.tracking.value.field_id; null is the empty many2one (Odoo False). */
  readonly field: TrackingFieldRef | null;
  /** env.is_system(): the user belongs to base.group_system. */
  readonly isSystem: boolean;
  /** model._fields.get(field.name) found the field. */
  readonly fieldExists: boolean;
  /** model.has_field_access(model_field, 'read') for the current user. */
  readonly canReadField: boolean;
}

/**
 * _filter_has_field_access (:29-44): a tracking linked to a field is readable
 * when the user can read that field; an unlinked tracking is readable only by
 * system users. A field that no longer exists is never readable, even for a
 * system user.
 */
export function hasTrackingFieldAccess(values: TrackingFieldAccessValues): boolean {
  if (!values.field) {
    return values.isSystem;
  }
  return values.fieldExists && values.canReadField;
}

export interface TrackingFreeFieldAccessValues {
  /** mail.tracking.value.field_id; null is the empty many2one (Odoo False). */
  readonly field: TrackingFieldRef | null;
  /** model._fields.get(field.name) found the field. */
  readonly fieldExists: boolean;
  /** field.groups is truthy: an access group restricts the field. */
  readonly hasGroups: boolean;
}

/**
 * _filter_free_field_access (:46-56): available to every user only when the
 * tracking is linked to an existing field without an access group.
 */
export function hasTrackingFreeFieldAccess(values: TrackingFreeFieldAccessValues): boolean {
  return values.field !== null && values.fieldExists && !values.hasGroups;
}

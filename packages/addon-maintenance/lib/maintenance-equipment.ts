// Pure ports of maintenance.equipment computes, defaults and search helpers.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), lines 119-237.

import { isOdooTruthy, type OdooDomain } from './maintenance-common';

/** The serial-number constraint message (`:203-206`). */
export const SERIAL_NO_UNIQUE_MESSAGE = 'Another asset already exists with this serial number!';

/**
 * `_compute_display_name` (`:126-131`): a serial number appends '/serial' to
 * the name; without one the name is the display name.
 */
export function computeEquipmentDisplayName(values: {
  readonly name: string | null;
  readonly serialNo: string | null;
}): string | null {
  if (values.serialNo) {
    return `${values.name ?? ''}/${values.serialNo}`;
  }
  return values.name;
}

/**
 * `_compute_owner` (`:173-180`): the owner methods map False to the current
 * owner and 'other' to the current user; every other selection value falls
 * back to the current user.
 */
export function computeOwner(values: {
  readonly equipmentAssignTo: string | null;
  readonly ownerUserId: bigint | null;
  readonly currentUserId: bigint;
}): bigint | null {
  if (values.equipmentAssignTo === null) return values.ownerUserId;
  return values.currentUserId;
}

/**
 * `_compute_equipment_assignment_fields` (`:183-192`): only the 'other'
 * handler exists in the base module; it keeps the assign fields that are set
 * (False otherwise) and stamps today's assign date. Extension handlers in
 * hr_maintenance are outside this slice.
 */
export function computeAssignmentValues(values: {
  readonly equipmentAssignTo: string | null;
  readonly assignFieldValues?: Readonly<Record<string, unknown>>;
  readonly today: string;
}): Record<string, unknown> {
  if (values.equipmentAssignTo !== 'other') return {};
  const result: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(values.assignFieldValues ?? {})) {
    result[field] = isOdooTruthy(value) ? value : false;
  }
  result.assign_date = values.today;
  return result;
}

/** `_compute_is_assigned` (`:195-197`): an owner means assigned. */
export function computeIsAssigned(ownerUserId: bigint | null): boolean {
  return ownerUserId !== null;
}

/** `_onchange_category_id` (`:200-201`): the category technician is copied. */
export function computeCategoryOnchange(technicianUserId: bigint | null): bigint | null {
  return technicianUserId;
}

/**
 * `_serial_no` unique constraint (`:203-206`) as a pure comparator. Odoo's
 * False is SQL NULL and NULL never conflicts; any other equal value does.
 */
export function checkSerialNoUnique(
  serialNo: string | null,
  existingSerialNos: readonly (string | null)[],
): string | null {
  if (serialNo === null) return null;
  return existingSerialNos.some((existing) => existing === serialNo)
    ? SERIAL_NO_UNIQUE_MESSAGE
    : null;
}

/**
 * `_read_group_category_ids` (`:222-229`): a superuser searches without a
 * domain, everyone else is restricted to the allowed companies.
 */
export function computeReadGroupCategoryDomain(values: {
  readonly su: boolean;
  readonly companyIds: readonly bigint[];
}): OdooDomain {
  if (values.su) return [];
  return [['company_id', 'in', [...values.companyIds]]];
}

/**
 * `_search_is_assigned` (`:231-237`): only '=' and '!=' over a boolean are
 * supported (null is Odoo's NotImplemented); the domain tests the owner.
 */
export function searchIsAssignedDomain(operator: string, value: boolean): OdooDomain | null {
  if (operator !== '=' && operator !== '!=') return null;
  const isEquipmentAssigned = (operator === '=') === value;
  return [['owner_user_id', isEquipmentAssigned ? '!=' : '=', false]];
}

/**
 * `_track_log_get_default_subtype` (`:119-123`): an owner change on a
 * record that has an owner uses the assignment subtype; otherwise the mail
 * thread default (the empty recordset here) is used.
 */
export function computeTrackLogSubtype(values: {
  readonly trackInitValues: readonly string[];
  readonly ownerUserId: bigint | null;
  readonly assignSubtypeId: bigint;
  readonly defaultSubtypeId: bigint | null;
}): bigint | null {
  if (values.trackInitValues.includes('owner_user_id') && values.ownerUserId !== null) {
    return values.assignSubtypeId;
  }
  return values.defaultSubtypeId;
}

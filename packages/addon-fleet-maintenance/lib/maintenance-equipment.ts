// Pure ports of the fleet_maintenance extension of maintenance.equipment.
// Source: odoo-old/addons/fleet_maintenance/models/maintenance_equipment.py
// (pinned 67611077d3ee):
//   equipment_assign_to field                 :10-11
//   _compute_is_assigned                      :15-19
//   _get_assign_fields                        :21-22
//   _get_owner_methods_by_equipment_assign_to  :24-29
//   _get_assignment_handlers_by_equipment_assign_to :31-39
//   _search_is_assigned                       :41-48
// The ORM compute/store wiring, the vehicle unlink ('set other'), the
// assign-date stamp and the searches stay in the caller.

import { isOdooTruthy, type DomainLeaf, type OdooDomain } from '@odoo/addon-maintenance';

/**
 * `equipment_assign_to` default (:10-11): the field defaults to a vehicle
 * (the selection label, `required` and `ondelete={'vehicle': 'set other'}`
 * are field/ORM configuration).
 */
export const DEFAULT_EQUIPMENT_ASSIGN_TO = 'vehicle';

/** `_get_assign_fields` (:21-22): the base assign fields plus `vehicle_id`. */
export function getAssignFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'vehicle_id'];
}

/**
 * `_compute_is_assigned` (:15-19): `any(equipment[field] for field in
 * assign_fields)`, with the values in `_get_assign_fields()` order. The
 * override replaces the base owner test, so a set vehicle alone marks the
 * equipment assigned.
 */
export function computeIsAssignedFromFields(fieldValues: readonly unknown[]): boolean {
  return fieldValues.some((value) => isOdooTruthy(value));
}

export interface OwnerMethodValues {
  readonly equipmentAssignTo: string | null;
  /** `owner_user_id`, kept when no assign-to is selected. */
  readonly ownerUserId: bigint | null;
  /** `vehicle_id.manager_id.id`; empty when the vehicle or its manager is unset. */
  readonly vehicleManagerUserId: bigint | null;
  readonly currentUserId: bigint;
}

/**
 * `_get_owner_methods_by_equipment_assign_to` (:24-29) with the base dict
 * (maintenance.py:158-162) and `_compute_owner` (maintenance.py:173-180):
 * an unset selection keeps the stored owner, `other` takes the current user,
 * `vehicle` takes the vehicle manager or the current user, and a selection
 * with no method falls back to the current user.
 */
export function computeOwnerUserId(values: OwnerMethodValues): bigint | null {
  switch (values.equipmentAssignTo) {
    case null:
      return values.ownerUserId;
    case 'other':
      return values.currentUserId;
    case 'vehicle':
      // `eq.vehicle_id.manager_id.id or self.env.user.id` (:27)
      return isOdooTruthy(values.vehicleManagerUserId)
        ? values.vehicleManagerUserId
        : values.currentUserId;
    default:
      return values.currentUserId;
  }
}

export interface AssignmentHandlerValues {
  readonly equipmentAssignTo: string | null;
  /** The field names of `_get_assign_fields()`: base fields plus `vehicle_id`. */
  readonly assignFields: readonly string[];
  /** The equipment's current value per assign field (an unset many2one is null). */
  readonly assignFieldValues: Readonly<Record<string, unknown>>;
}

/**
 * `_get_assignment_handlers_by_equipment_assign_to` (:31-39) with the base
 * handler (maintenance.py:167-170): the vehicle handler keeps only
 * `vehicle_id` and sets every other assign field to False; the base `other`
 * handler keeps every set field. An unset or unknown selection has no handler.
 * `assign_date` is stamped by `_compute_equipment_assignment_fields`
 * (maintenance.py:183-192), the caller.
 */
export function computeAssignmentHandlerValues(
  values: AssignmentHandlerValues,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (values.equipmentAssignTo === 'vehicle') {
    for (const field of values.assignFields) {
      const value = values.assignFieldValues[field];
      result[field] = field === 'vehicle_id' && isOdooTruthy(value) ? value : false;
    }
    return result;
  }
  if (values.equipmentAssignTo === 'other') {
    for (const field of values.assignFields) {
      const value = values.assignFieldValues[field];
      result[field] = isOdooTruthy(value) ? value : false;
    }
    return result;
  }
  return result;
}

/**
 * Odoo's n-ary domain iteration (odoo/orm/domains.py:641-651): all operators
 * first, then the operands; a single operand needs no operator.
 */
function combineDomain(operator: '|' | '&', leaves: readonly DomainLeaf[]): OdooDomain {
  if (leaves.length <= 1) return [...leaves];
  return [...Array<string>(leaves.length - 1).fill(operator), ...leaves];
}

/**
 * `_search_is_assigned` (:41-48): only '=' and '!=' over a boolean are
 * supported (null is Odoo's NotImplemented); assigned is
 * `Domain.OR(field != False ...)`, unassigned `Domain.AND(field = False ...)`
 * over the assign fields.
 */
export function searchIsAssignedDomain(
  operator: string,
  value: boolean,
  assignFields: readonly string[],
): OdooDomain | null {
  if (operator !== '=' && operator !== '!=') return null;
  if (value !== true && value !== false) return null;
  const isEquipmentAssigned = (operator === '=') === value;
  const leaves: DomainLeaf[] = assignFields.map((field) => [
    field,
    isEquipmentAssigned ? '!=' : '=',
    false,
  ]);
  return combineDomain(isEquipmentAssigned ? '|' : '&', leaves);
}

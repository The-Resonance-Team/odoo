// Pure ports of the hr_maintenance extension of hr.employee and
// hr.employee.public.
// Source: odoo-old/addons/hr_maintenance/models/hr_employee.py (pinned
// 67611077d3ee)
//   _compute_equipment_count :10-13
// and hr_employee_public.py:9 (the related equipment_count).

/** `_compute_equipment_count` (:10-13): the one2many length. */
export function computeEquipmentCount(equipmentIds: readonly bigint[]): number {
  return equipmentIds.length;
}

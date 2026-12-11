// Pure plan of the hr_maintenance departure cleanup.
// Source: odoo-old/addons/hr_maintenance/models/hr_employee_departure.py
// (pinned 67611077d3ee): action_register :9-30.
// The message_post calls, the recordset union and the write stay in the caller.

/** One departure: its employee display name and that employee's equipment. */
export interface DepartureEquipment {
  readonly employeeName: string;
  readonly equipmentIds: readonly bigint[];
}

export interface DepartureCleanupPlan {
  /** The chatter message on each employee, when it has equipment. */
  readonly employeeMessages: readonly { readonly employeeName: string; readonly body: string }[];
  /** The chatter message on each equipment. */
  readonly equipmentMessages: readonly {
    readonly equipmentId: bigint;
    readonly body: string;
  }[];
  /** Every equipment of every departure, the ids Odoo unassigns at the end. */
  readonly unassignedEquipmentIds: readonly bigint[];
}

/**
 * `action_register` (:9-30): each departure with equipment posts one message
 * on the employee (singular for one, plural otherwise - the singular reads
 * `self.employee_id.name`, the first departure's employee, as Odoo does) and
 * one on each equipment ("Equipment unassigned due to the end of
 * collaboration with <name>"), then every equipment is unassigned.
 */
export function planDepartureEquipmentCleanup(
  departures: readonly DepartureEquipment[],
): DepartureCleanupPlan {
  const employeeMessages: { employeeName: string; body: string }[] = [];
  const equipmentMessages: { equipmentId: bigint; body: string }[] = [];
  const unassignedEquipmentIds: bigint[] = [];
  const firstEmployeeName = departures[0]?.employeeName ?? '';
  for (const departure of departures) {
    if (departure.equipmentIds.length === 0) continue;
    const body =
      departure.equipmentIds.length === 1
        ? `1 equipment has been unassigned from ${firstEmployeeName}`
        : `${departure.equipmentIds.length} equipments have been unassigned from ${departure.employeeName}`;
    employeeMessages.push({ employeeName: departure.employeeName, body });
    for (const equipmentId of departure.equipmentIds) {
      equipmentMessages.push({
        equipmentId,
        body: `Equipment unassigned due to the end of collaboration with ${departure.employeeName}`,
      });
    }
    unassignedEquipmentIds.push(...departure.equipmentIds);
  }
  return { employeeMessages, equipmentMessages, unassignedEquipmentIds };
}

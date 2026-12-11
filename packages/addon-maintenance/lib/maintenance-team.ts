// Pure ports of the maintenance.team dashboard counts and alias defaults.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), lines 531-553.

/** One `_read_group` row of `_compute_todo_requests` (`:535`). */
export interface TodoRequestRow {
  /** `schedule_date:year`, null for an unscheduled request. */
  readonly scheduleYear: number | null;
  /** `priority`, '3' is high. */
  readonly priority: string | null;
  readonly state: string;
  readonly count: number;
}

export interface TodoRequestCounts {
  readonly todoRequestCount: number;
  readonly todoRequestCountDate: number;
  readonly todoRequestCountHighPriority: number;
  readonly todoRequestCountChangesRequested: number;
  readonly todoRequestCountUnscheduled: number;
}

/**
 * `_compute_todo_requests` (`:531-540`): the read-group rows are an input;
 * the scheduled count keeps rows with a schedule year, high priority is
 * '3', changes requested is that state, and unscheduled is the total minus
 * the scheduled count.
 */
export function computeTodoRequestCounts(rows: readonly TodoRequestRow[]): TodoRequestCounts {
  const todoRequestCount = rows.reduce((total, row) => total + row.count, 0);
  const todoRequestCountDate = rows.reduce(
    (total, row) => total + (row.scheduleYear ? row.count : 0),
    0,
  );
  const todoRequestCountHighPriority = rows.reduce(
    (total, row) => total + (row.priority === '3' ? row.count : 0),
    0,
  );
  const todoRequestCountChangesRequested = rows.reduce(
    (total, row) => total + (row.state === 'changes_requested' ? row.count : 0),
    0,
  );
  return {
    todoRequestCount,
    todoRequestCountDate,
    todoRequestCountHighPriority,
    todoRequestCountChangesRequested,
    todoRequestCountUnscheduled: todoRequestCount - todoRequestCountDate,
  };
}

/** `_compute_equipment` (`:543-545`): the team equipment count. */
export function computeTeamEquipmentCount(equipmentIds: readonly bigint[]): number {
  return equipmentIds.length;
}

export interface AliasCreationValues {
  readonly aliasModelId: bigint;
  readonly aliasDefaults?: Record<string, unknown>;
}

/**
 * `_alias_get_creation_values` (`:547-553`): the request model is always
 * set; an existing team merges its id into the alias defaults. Parsing the
 * Python literal (`ast.literal_eval`) is out of scope: the defaults are an
 * input already parsed.
 */
export function computeAliasCreationValues(values: {
  readonly id: bigint | null;
  readonly requestModelId: bigint;
  readonly aliasDefaults: Readonly<Record<string, unknown>>;
}): AliasCreationValues {
  if (values.id === null) return { aliasModelId: values.requestModelId };
  return {
    aliasModelId: values.requestModelId,
    aliasDefaults: { ...values.aliasDefaults, maintenance_team_id: values.id },
  };
}

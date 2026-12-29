// Pure task counting of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/sale_order.py
//   _compute_tasks_ids :92-118
//   _tasks_ids_domain  :179-180
// The read group, the many2many writes and the SQL are the caller's.

import { CLOSED_TASK_STATES, type DomainLeaf } from '@odoo/addon-project';

/** One `_read_group` row grouped by (sale_order_id, state). */
export interface TaskGroupRow {
  readonly saleOrderId: bigint | null;
  readonly state: string;
  /** Aggregate `id:recordset`. */
  readonly taskIds: readonly bigint[];
  /** Aggregate `__count`. */
  readonly count: number;
}

/**
 * A task of the null-order group: its order comes from its sale line.
 * `saleLineOrderId` is null when the sale line has no order.
 */
export type OrphanTaskOrderByTask = ReadonlyMap<bigint, bigint | null>;

export interface SaleOrderTaskCounts {
  readonly tasksIds: readonly bigint[];
  readonly tasksCount: number;
  readonly closedTaskCount: number;
}

/**
 * `_compute_tasks_ids` (:92-118): groups with an order fill that order's
 * tasks; a group without one (tasks whose sale_order_id is empty) goes to the
 * order of each task's sale line. Orders without any group are cleared. A
 * many2many link dedupes, so repeated task ids keep their first position.
 */
export function computeTasksIds(
  orderIds: readonly bigint[],
  rows: readonly TaskGroupRow[],
  orphanTaskOrders: OrphanTaskOrderByTask,
  closedStates: readonly string[] = CLOSED_TASK_STATES,
): Map<bigint, SaleOrderTaskCounts> {
  const closed = new Set(closedStates);
  const result = new Map<bigint, SaleOrderTaskCounts>(
    orderIds.map((id) => [id, { tasksIds: [], tasksCount: 0, closedTaskCount: 0 }]),
  );
  const add = (
    orderId: bigint,
    taskIds: readonly bigint[],
    count: number,
    isClosed: boolean,
  ): void => {
    const current = result.get(orderId);
    if (!current) {
      return;
    }
    const merged = [...current.tasksIds];
    for (const taskId of taskIds) {
      if (!merged.includes(taskId)) {
        merged.push(taskId);
      }
    }
    result.set(orderId, {
      tasksIds: merged,
      tasksCount: current.tasksCount + count,
      closedTaskCount: current.closedTaskCount + (isClosed ? count : 0),
    });
  };
  for (const row of rows) {
    if (row.saleOrderId !== null) {
      add(row.saleOrderId, row.taskIds, row.count, closed.has(row.state));
    } else {
      for (const taskId of row.taskIds) {
        const orderId = orphanTaskOrders.get(taskId) ?? null;
        if (orderId !== null) {
          add(orderId, [taskId], 1, closed.has(row.state));
        }
      }
    }
  }
  return result;
}

/**
 * `_tasks_ids_domain` (:179-180), parsed: `is_template = False AND
 * project_id != False AND (sale_line_id in lines OR sale_order_id in orders) AND
 * has_template_ancestor = False`. Odoo writes the leaves with a prefix `|`;
 * the structure makes the parsed grouping explicit.
 */
export interface TasksIdsDomain {
  readonly isTemplate: DomainLeaf;
  readonly hasProject: DomainLeaf;
  readonly lineOrOrder: readonly [DomainLeaf, DomainLeaf];
  readonly hasNoTemplateAncestor: DomainLeaf;
}

export function getTasksIdsDomain(
  orderLineIds: readonly bigint[],
  orderIds: readonly bigint[],
): TasksIdsDomain {
  return {
    isTemplate: { field: 'is_template', operator: '=', value: false },
    hasProject: { field: 'project_id', operator: '!=', value: false },
    lineOrOrder: [
      { field: 'sale_line_id', operator: 'in', value: [...orderLineIds] },
      { field: 'sale_order_id', operator: 'in', value: [...orderIds] },
    ],
    hasNoTemplateAncestor: { field: 'has_template_ancestor', operator: '=', value: false },
  };
}

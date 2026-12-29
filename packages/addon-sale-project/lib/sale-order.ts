// Pure sale order computes of Odoo 20 sale_project.
// Source: odoo-old/addons/sale_project/models/sale_order.py
//   default_get                        :15-21
//   _compute_project_required          :40-56
//   _compute_milestone_count           :58-66
//   _compute_is_product_milestone      :68-70
//   _compute_show_project_and_task_button :72-76
//   _compute_visible_project           :120-127
//   _compute_completed_task_percentage :309-311
//   get_first_service_line             :319-323
// Searches, read groups and creates stay in the caller.

/** The sale order line fields these decisions read. */
export interface SaleOrderLineRef {
  readonly id: bigint;
  readonly sequence: number;
  readonly productType: string;
  /** `is_service`: the product is a service. */
  readonly isService: boolean;
  readonly serviceTracking: string;
  readonly taskId: bigint | null;
  /** `product_id.project_id`. */
  readonly productProjectId: bigint | null;
  readonly productServicePolicy: string;
  /** `_is_product_line()`: not a section or a note. */
  readonly isProductLine: boolean;
}

/** `default_get` (:15-21): the origin of an order created from a task. */
export function computeOriginFromTask(
  fields: readonly string[],
  taskId: bigint | null,
  taskName: string,
): string | undefined {
  if (fields.includes('origin') && taskId !== null) {
    return `[Project] ${taskName}`;
  }
  return undefined;
}

/** `_compute_project_required` (:40-56). */
export function computeProjectRequired(lines: readonly SaleOrderLineRef[]): boolean {
  return (
    lines.every(
      (line) =>
        line.serviceTracking !== 'project_only' && line.serviceTracking !== 'task_in_project',
    ) &&
    lines.some(
      (line) =>
        line.serviceTracking === 'task_global_project' &&
        line.taskId === null &&
        line.productProjectId === null,
    )
  );
}

/** `_compute_milestone_count` (:58-66): milestones summed over the order lines. */
export function computeMilestoneCount(
  orderLineIdsByOrder: ReadonlyMap<bigint, readonly bigint[]>,
  milestoneCountRows: readonly { readonly saleLineId: bigint; readonly count: number }[],
): Map<bigint, number> {
  const countByLine = new Map<bigint, number>();
  for (const row of milestoneCountRows) {
    countByLine.set(row.saleLineId, row.count);
  }
  const result = new Map<bigint, number>();
  for (const [orderId, lineIds] of orderLineIdsByOrder) {
    result.set(
      orderId,
      lineIds.reduce((sum, lineId) => sum + (countByLine.get(lineId) ?? 0), 0),
    );
  }
  return result;
}

/**
 * `_compute_is_product_milestone` (:68-70): Odoo assigns a recordset to a
 * Boolean, so any milestone-invoiced product makes it true.
 */
export function computeIsProductMilestone(servicePolicies: readonly string[]): boolean {
  return servicePolicies.includes('delivered_milestones');
}

export interface ProjectButtonValues {
  readonly showProjectButton: boolean;
  readonly showCreateProjectButton: boolean;
}

/**
 * `_compute_show_project_and_task_button` (:72-76): a project count shows the
 * project button; the create button only depends on the manager group.
 */
export function computeShowProjectAndTaskButton(
  projectCount: number,
  isProjectManager: boolean,
): ProjectButtonValues {
  return {
    showProjectButton: Boolean(projectCount),
    showCreateProjectButton: isProjectManager,
  };
}

/** `_compute_visible_project` (:120-127): only task_in_project products show the field. */
export function computeVisibleProject(serviceTrackings: readonly string[]): boolean {
  return serviceTrackings.includes('task_in_project');
}

/** `_compute_completed_task_percentage` (:309-311): a ratio, 0 without tasks. */
export function computeCompletedTaskPercentage(
  tasksCount: number,
  closedTaskCount: number,
): number {
  return tasksCount ? closedTaskCount / tasksCount : 0;
}

/**
 * `get_first_service_line` (:319-323): the first service line, or null when
 * the caller must raise its translated UserError.
 */
export function getFirstServiceLine<T extends { readonly isService: boolean }>(
  lines: readonly T[],
): T | null {
  return lines.find((line) => line.isService) ?? null;
}

/**
 * `action_view_project_ids` / `action_view_milestone` select the first line
 * after sorting by sequence. Ties keep the input order, like Python's stable
 * sort.
 */
export function sortLinesBySequence<T extends { readonly sequence: number }>(
  lines: readonly T[],
): T[] {
  return [...lines].sort((left, right) => left.sequence - right.sequence);
}

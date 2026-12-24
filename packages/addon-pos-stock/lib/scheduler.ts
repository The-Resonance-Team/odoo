// Pure part of pos_stock's `stock.rule` extension: the scheduler task count.

/**
 * `_get_scheduler_tasks_to_do`: pos_stock adds one task, the closing-session
 * alert, to the base scheduler count.
 */
export function countSchedulerTasks(baseCount: number): number {
  return baseCount + 1;
}

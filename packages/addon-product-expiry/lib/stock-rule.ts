// Pure ports of the product_expiry extensions of stock.rule.
// Source: odoo-old/addons/product_expiry/models/stock_rule.py (pinned
// 67611077d3ee):
//   _run_scheduler_tasks      :8-13
//   _get_scheduler_tasks_to_do :15-17

export interface SchedulerRunPlan {
  /** The lot alert is always run after the super scheduler tasks. */
  readonly runLotAlertDateExceeded: true;
  /** With a new cursor, the cron progress is committed. */
  readonly commitProgress: boolean;
}

/**
 * `_run_scheduler_tasks` (:8-13): after the super tasks, run the lot alert
 * and, when the scheduler uses a new cursor, commit one progress step.
 */
export function planSchedulerRun(useNewCursor: boolean): SchedulerRunPlan {
  return { runLotAlertDateExceeded: true, commitProgress: useNewCursor };
}

/** `_get_scheduler_tasks_to_do` (:15-17): the super count plus the lot alert. */
export function computeSchedulerTasksToDo(baseCount: number): number {
  return baseCount + 1;
}

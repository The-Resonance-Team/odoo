// `CLOSED_STATES` (project_task.py:83-86: {'1_done': 'Done', '1_canceled': 'Cancelled'})
// shared by the task computes. It is implementation, not an entry point.
const CLOSED_STATES: ReadonlySet<string> = new Set(['1_done', '1_canceled']);

/** Membership in the `CLOSED_STATES` keys. */
export function isClosedTaskState(state: string): boolean {
  return CLOSED_STATES.has(state);
}

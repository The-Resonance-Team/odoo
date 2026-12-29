// Pure ports of the project_todo todo_done_checkmark field widget.
// Source: odoo-old/addons/project_todo/static/src/components/
// todo_done_checkmark/todo_done_checkmark.js (pinned 67611077d3ee):
// props :9-14, setup :22-30, actualize/freeze :37-47, onDoneToggled :53-63,
// extractProps :69-72.

/** project.task.state, a selection; false is Odoo's empty value. */
export type TodoStateValue = string | false | null | undefined;

/** The extra props beyond the standard field props (:9-14). */
export const TODO_DONE_CHECKMARK_EXTRA_PROPS = ['showLabel', 'withCommand', 'viewType'] as const;

/**
 * onMounted (:22-25): the state to return to when unchecking. A done to-do
 * remembers 01_in_progress; anything else keeps its own value.
 */
export function computeTodoNotDoneState(fieldValue: TodoStateValue): TodoStateValue {
  return fieldValue === '1_done' ? '01_in_progress' : fieldValue;
}

/** useEffect (:26-30): the checkmark is done exactly when the value is 1_done. */
export function computeTodoIsDone(fieldValue: TodoStateValue): boolean {
  return fieldValue === '1_done';
}

/** useEffect (:26-30): a frozen checkmark skips the reload while re-rendering. */
export function shouldReloadTodoDoneState(notReloadState: boolean): boolean {
  return !notReloadState;
}

/**
 * onDoneToggled (:54): a not-done value becomes 1_done; a done one returns to
 * the state remembered on mount.
 */
export function computeTodoToggledValue(
  fieldValue: TodoStateValue,
  notDoneState: TodoStateValue,
): TodoStateValue {
  return fieldValue !== '1_done' ? '1_done' : notDoneState;
}

/**
 * onDoneToggled (:55-62): card and list views go through the state selection
 * field update (super.updateRecord); every other view updates the record
 * value directly. Both are caller behavior; only the branch is ported.
 */
export function shouldUseStateSelectionUpdate(viewType: string | null | undefined): boolean {
  return viewType === 'card' || viewType === 'list';
}

// Pure ports of the project_todo share target item.
// Source: odoo-old/addons/project_todo/static/src/webclient/share_target/
// todo_share_target_item.js (pinned 67611077d3ee): :6-26.

/** The item registration metadata (:7-9, :26). */
export const TODO_SHARE_TARGET = {
  name: 'To-Do',
  sequence: 6,
  registryCategory: 'share_target_items',
  registryKey: 'todo_project',
} as const;

/** The To-Do form view reference added to the context (:23). */
export const TODO_SHARE_TARGET_FORM_VIEW_REF = 'project_todo.project_task_view_todo_form';

/**
 * defaultState (:11-16): inherit the project share target state and force
 * default_project_id to false. The input is not mutated.
 */
export function computeTodoShareTargetState<T extends Readonly<Record<string, unknown>>>(
  parentState: T,
): Omit<T, 'default_project_id'> & { readonly default_project_id: false } {
  const rest: Omit<T, 'default_project_id'> = parentState;
  return { ...rest, default_project_id: false };
}

/**
 * context (:20-25): inherit the project share target context and point at the
 * To-Do form view. updateProjects (:18) is an empty override: no project
 * update happens, so there is no decision to port.
 */
export function computeTodoShareTargetContext<T extends Readonly<Record<string, unknown>>>(
  parentContext: T,
): Omit<T, 'form_view_ref'> & { readonly form_view_ref: string } {
  const rest: Omit<T, 'form_view_ref'> = parentContext;
  return { ...rest, form_view_ref: TODO_SHARE_TARGET_FORM_VIEW_REF };
}

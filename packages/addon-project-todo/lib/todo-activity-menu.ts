// Pure ports of the project_todo activity menu patch.
// Source: odoo-old/addons/project_todo/static/src/core/web/
// activity_menu_patch.js (pinned 67611077d3ee): setup command :13-24,
// createActivityTodo :27-38, availableViews :40-45, loadTodoViews :47-53,
// onClickAction/openActivityGroup :55-67.

export interface TodoActivityMenuGroup {
  readonly is_todo?: boolean;
  readonly [key: string]: unknown;
}

/** The command palette entry registered in setup (:13-24). */
export const TODO_ACTIVITY_COMMAND = {
  name: 'Add a To-Do',
  category: 'activity',
  hotkey: 'alt+shift+t',
  global: true,
} as const;

/** createActivityTodo (:28-30): the wizard is created with the current user. */
export function buildTodoWizardCreateValues(userId: bigint): { readonly user_id: bigint } {
  return { user_id: userId };
}

export interface TodoWizardDialogValues {
  readonly title: string;
  readonly resModel: 'mail.activity.todo.create';
  readonly resId: bigint;
  readonly preventCreate: true;
  readonly size: 'md';
}

/** createActivityTodo (:31-37): the form dialog opening the created wizard. */
export function buildTodoWizardDialog(wizardId: bigint, title: string): TodoWizardDialogValues {
  return {
    title,
    resModel: 'mail.activity.todo.create',
    resId: wizardId,
    preventCreate: true,
    size: 'md',
  };
}

/** availableViews (:41): a To-Do group is the one flagged is_todo. */
export function isTodoActivityGroup(group: TodoActivityMenuGroup): boolean {
  return Boolean(group.is_todo);
}

/** onClickAction (:56-58) and openActivityGroup (:63-65) load the views first for a To-Do group. */
export function shouldLoadTodoViews(group: TodoActivityMenuGroup): boolean {
  return isTodoActivityGroup(group);
}

/** availableViews (:40-45): To-Do groups use the loaded To-Do views, others the base views. */
export function selectAvailableViews<T>(
  group: TodoActivityMenuGroup,
  todoViews: T,
  defaultViews: T,
): T {
  return isTodoActivityGroup(group) ? todoViews : defaultViews;
}

// Pure ports of the project_todo form and list action menus.
// Source: odoo-old/addons/project_todo/static/src/views/
// (pinned 67611077d3ee):
//   todo_form/todo_form_controller.js actionMenuItems :45-69
//   todo_form/todo_form_cog_menu.js _registryItems :4-6
//   todo_list/todo_list_controller.js actionMenuItems :4-12.

export interface TodoActionMenuItem {
  readonly key?: string;
  readonly description?: string;
  readonly [key: string]: unknown;
}

export interface TodoActionMenuItems {
  readonly action?: readonly TodoActionMenuItem[];
  readonly print?: readonly unknown[];
  readonly [key: string]: unknown;
}

export interface TodoActionMenuResult {
  readonly action: readonly TodoActionMenuItem[];
  readonly print: readonly never[];
  readonly [key: string]: unknown;
}

/** todo_form_controller.js:46 keeps these action keys. */
export const TODO_FORM_ACTION_KEYS = [
  'archive',
  'unarchive',
  'duplicate',
  'delete',
  'openHistoryDialog',
] as const;

/** todo_list_controller.js:6 keeps these action keys. */
export const TODO_LIST_ACTION_KEYS = [
  'export',
  'archive',
  'unarchive',
  'duplicate',
  'delete',
] as const;

/** todo_form_cog_menu.js:4-6 returns no registry items. */
export const TODO_FORM_COG_MENU_KEYS: readonly string[] = [];

export interface TodoFormMenuOptions {
  /** res.users has_group('project.group_project_user'). */
  readonly projectAccess: boolean;
  /** project.task.project_id; null/false when unset. */
  readonly projectId: bigint | null;
  /** Translation of "Convert to Task". */
  readonly convertLabel: string;
}

/**
 * todo_form_controller.js:45-69: keep the form action keys, drop print, and
 * append Convert to Task when the user has project access and the to-do has
 * no project. The input is not mutated (Odoo mutates menuItems).
 */
export function filterTodoFormActionMenu(
  menuItems: TodoActionMenuItems,
  options: TodoFormMenuOptions,
): TodoActionMenuResult {
  const actions =
    menuItems.action?.filter((action) =>
      (TODO_FORM_ACTION_KEYS as readonly string[]).includes(action.key ?? ''),
    ) ?? [];
  const filteredActions = [...actions];
  if (options.projectAccess && !options.projectId) {
    filteredActions.push({ description: options.convertLabel });
  }
  return { ...menuItems, action: filteredActions, print: [] };
}

/**
 * todo_list_controller.js:4-12: keep the list action keys and drop print.
 * archiveEnabled is set on the controller and stays caller behavior.
 */
export function filterTodoListActionMenu(menuItems: TodoActionMenuItems): TodoActionMenuResult {
  return {
    ...menuItems,
    action:
      menuItems.action?.filter((action) =>
        (TODO_LIST_ACTION_KEYS as readonly string[]).includes(action.key ?? ''),
      ) ?? [],
    print: [],
  };
}

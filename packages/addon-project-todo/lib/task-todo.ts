// Pure ports of the project_todo project.task extensions.
// Source: odoo-old/addons/project_todo/models/project_task.py
// (pinned 67611077d3ee):
//   create :12-22
//   action_convert_to_task :24-32
//   get_todo_views_id :34-48
//   _notify_get_recipients_groups :50-58

export interface TodoTaskCreateValues {
  /** vals['name']; a truthy value skips the override. */
  readonly name?: string | null;
  /** vals['project_id']. */
  readonly projectId?: bigint | null;
  /** vals['parent_id']. */
  readonly parentId?: bigint | null;
  /**
   * vals['description'] after html2plaintext. null/undefined means the raw
   * description is falsy; '' means it is present but converts to no text
   * (Odoo then keeps the derived empty name, it does not fall back).
   */
  readonly descriptionText?: string | null;
  /** Translation of "Untitled to-do". */
  readonly untitledLabel?: string;
}

/** Python len() counts code points, not UTF-16 code units. */
function truncateTodoName(name: string): string {
  const chars = Array.from(name);
  return chars.length > 100 ? `${chars.slice(0, 97).join('')}...` : name;
}

/**
 * create (project_task.py:14-21): only a value without name, project and
 * parent is named here. A description gives its first plain-text line with
 * every '*' removed, truncated to 97 code points plus '...' past 100; no
 * description gives the untitled label. Returns null when Odoo leaves the
 * value unchanged.
 */
export function computeTodoTaskName(input: TodoTaskCreateValues): string | null {
  if (input.name || input.projectId || input.parentId) {
    return null;
  }
  if (input.descriptionText === null || input.descriptionText === undefined) {
    return input.untitledLabel ?? 'Untitled to-do';
  }
  const firstLine = input.descriptionText.trim().replaceAll('*', '').split('\n')[0];
  return truncateTodoName(firstLine);
}

export interface ConvertToTaskAction {
  readonly view_mode: 'form';
  readonly res_model: 'project.task';
  readonly res_id: bigint;
  readonly type: 'ir.actions.act_window';
}

/** action_convert_to_task (:27-32): the window action opening the task form. */
export function buildConvertToTaskAction(taskId: bigint): ConvertToTaskAction {
  return {
    view_mode: 'form',
    res_model: 'project.task',
    res_id: taskId,
    type: 'ir.actions.act_window',
  };
}

/**
 * action_convert_to_task (:26): the to-do takes its project's company. A
 * to-do without a project gets no company (Odoo False, modelled as null).
 */
export function computeConvertedTaskCompanyId(projectCompanyId: bigint | null): bigint | null {
  return projectCompanyId;
}

export type TodoMainViewType = 'kanban' | 'list' | 'form' | 'calendar' | 'activity';

export interface TodoMainView {
  readonly xmlid: string;
  readonly viewType: TodoMainViewType;
}

/** get_todo_views_id (:42-48): the ordered views of the To-Do app. */
export const TODO_MAIN_VIEWS: readonly TodoMainView[] = [
  { xmlid: 'project_todo.project_task_view_todo_kanban', viewType: 'kanban' },
  { xmlid: 'project_todo.project_task_view_todo_tree', viewType: 'list' },
  { xmlid: 'project_todo.project_task_view_todo_form', viewType: 'form' },
  { xmlid: 'project_todo.project_task_view_todo_calendar', viewType: 'calendar' },
  { xmlid: 'project_todo.project_task_view_todo_activity', viewType: 'activity' },
];

/**
 * get_todo_views_id (:42-48): the (id, view type) pairs in source order. The
 * xmlid-to-id resolution is the caller's (ir.model.data).
 */
export function resolveTodoViewIds(
  resolveXmlid: (xmlid: string) => bigint,
): (readonly [bigint, TodoMainViewType])[] {
  return TODO_MAIN_VIEWS.map((view) => [resolveXmlid(view.xmlid), view.viewType] as const);
}

/** Odoo's (group_name, group_method, group_data) tuple, as plain fields. */
export interface NotifyRecipientGroup {
  readonly name: string;
  readonly method: string;
  readonly data: Readonly<Record<string, unknown>>;
}

/**
 * _notify_get_recipients_groups (:53-56): a to-do without a project hides the
 * "View Task" button from portal recipients by setting has_button_access to
 * false on the 'portal' group. Odoo mutates group_data; this returns copies.
 */
export function applyTodoRecipientGroups(
  groups: readonly NotifyRecipientGroup[],
  hasProject: boolean,
): readonly NotifyRecipientGroup[] {
  if (hasProject) {
    return groups;
  }
  return groups.map((group) =>
    group.name === 'portal'
      ? { ...group, data: { ...group.data, has_button_access: false } }
      : group,
  );
}

// Pure ports of the project_todo mail.activity.todo.create wizard.
// Source: odoo-old/addons/project_todo/wizard/mail_activity_todo_create.py
// (pinned 67611077d3ee): fields :10-13, create_todo_activity :15-38.

export interface MailActivityTodoCreateField {
  readonly type: 'char' | 'date' | 'many2one' | 'html';
  readonly string?: string;
  readonly required?: boolean;
  readonly readOnly?: boolean;
  readonly index?: boolean;
  readonly relation?: string;
  readonly sanitizeStyle?: boolean;
  readonly default?: 'contextToday' | 'currentUser';
}

/**
 * The wizard field declarations (:10-13). Keys are the TS names; the Odoo
 * names are summary, date_deadline, user_id and note. Context today and the
 * current user are dynamic defaults resolved by computeTodoActivityDefaults.
 */
export const MAIL_ACTIVITY_TODO_CREATE_FIELDS = {
  summary: { type: 'char' },
  dateDeadline: {
    type: 'date',
    string: 'Due Date',
    index: true,
    required: true,
    default: 'contextToday',
  },
  userId: {
    type: 'many2one',
    string: 'Assigned to',
    relation: 'res.users',
    required: true,
    readOnly: true,
    default: 'currentUser',
  },
  note: { type: 'html', sanitizeStyle: true },
} as const satisfies Readonly<Record<string, MailActivityTodoCreateField>>;

export interface TodoActivityDefaults {
  readonly dateDeadline: string;
  readonly userId: bigint;
}

/**
 * The two dynamic defaults (:11-12): date_deadline is fields.Date.context_today
 * (the caller passes today's date) and user_id is the current user.
 */
export function computeTodoActivityDefaults(today: string, userId: bigint): TodoActivityDefaults {
  return { dateDeadline: today, userId };
}

export interface TodoActivityCreateInput {
  readonly summary: string | null;
  /** The note HTML. */
  readonly note: string | null;
  /** ISO date (YYYY-MM-DD). */
  readonly dateDeadline: string;
  readonly userId: bigint;
}

export interface TodoCreateValues {
  readonly name: string | null;
  readonly description: string | null;
  /** The wizard passes a Date; the task field is a Datetime (storage). */
  readonly dateDeadline: string;
  readonly userIds: readonly bigint[];
}

/** create_todo_activity (:16-21): the project.task create values. */
export function computeTodoCreateValues(input: TodoActivityCreateInput): TodoCreateValues {
  return {
    name: input.summary,
    description: input.note,
    dateDeadline: input.dateDeadline,
    userIds: [input.userId],
  };
}

export interface ActivityCreateValues {
  /** Odoo writes res_model_id; the caller resolves the ir.model id. */
  readonly resModel: 'project.task';
  readonly resId: bigint;
  readonly summary: string | null;
  readonly userId: bigint;
  readonly dateDeadline: string;
  readonly activityTypeId: bigint;
}

/**
 * create_todo_activity (:22-29): the mail.activity values for the created
 * to-do. The default activity type and the ir.model id are caller inputs.
 */
export function computeActivityCreateValues(
  input: TodoActivityCreateInput & { readonly todoId: bigint; readonly activityTypeId: bigint },
): ActivityCreateValues {
  return {
    resModel: 'project.task',
    resId: input.todoId,
    summary: input.summary,
    userId: input.userId,
    dateDeadline: input.dateDeadline,
    activityTypeId: input.activityTypeId,
  };
}

export interface TodoActivityNotification {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'success';
    readonly message: string;
  };
}

/** create_todo_activity (:31-38): the success notification action. */
export function buildTodoActivityNotification(message: string): TodoActivityNotification {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: { type: 'success', message },
  };
}

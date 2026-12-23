// Pure ports of the project_todo form history dialog decision.
// Source: odoo-old/addons/project_todo/static/src/views/todo_form/
// todo_form_controller.js (pinned 67611077d3ee): openHistoryDialog :71-111.

/** The only versioned field of the To-Do form (:73). */
export const TODO_HISTORY_FIELD = 'description';

/**
 * getStaticActionMenuItems (:33-43): the added openHistoryDialog item. The
 * "Version History" label is translated by the caller.
 */
export const TODO_HISTORY_ACTION = {
  key: 'openHistoryDialog',
  sequence: 50,
  icon: 'history',
} as const;

/** openHistoryDialog (:74): the metadata of the versioned field, if any. */
export function getTodoHistoryMetadata(
  historyMetadataByField: Readonly<Record<string, unknown>> | null | undefined,
  fieldName: string = TODO_HISTORY_FIELD,
): unknown {
  return historyMetadataByField?.[fieldName];
}

/** openHistoryDialog (:75): no metadata means nothing to restore. */
export function hasTodoHistory(
  historyMetadataByField: Readonly<Record<string, unknown>> | null | undefined,
  fieldName: string = TODO_HISTORY_FIELD,
): boolean {
  return Boolean(getTodoHistoryMetadata(historyMetadataByField, fieldName));
}

export interface TodoHistoryDialogDescriptor {
  readonly title: string;
  readonly noContentHelper: string;
  readonly recordId: bigint;
  readonly recordModel: string;
  readonly versionedFieldName: string;
  readonly historyMetadata: unknown;
}

export type TodoHistoryPlan =
  | { readonly kind: 'notification'; readonly message: string }
  | { readonly kind: 'dialog'; readonly dialog: TodoHistoryDialogDescriptor };

export interface TodoHistoryPlanInput {
  readonly historyMetadataByField: Readonly<Record<string, unknown>> | null | undefined;
  readonly recordId: bigint;
  readonly recordModel: string;
  /** Translation of "To-do History". */
  readonly title: string;
  /** The markup helper shown when the versioned field was empty. */
  readonly noContentHelper: string;
  /** Translation of the missing-history notification. */
  readonly missingMessage: string;
  readonly fieldName?: string;
}

/**
 * openHistoryDialog (:71-111): a missing metadata notifies and stops; a
 * present one opens the dialog for the versioned field. The restore
 * confirmation and the record update are caller behavior.
 */
export function planTodoHistoryDialog(input: TodoHistoryPlanInput): TodoHistoryPlan {
  const versionedFieldName = input.fieldName ?? TODO_HISTORY_FIELD;
  const historyMetadata = getTodoHistoryMetadata(input.historyMetadataByField, versionedFieldName);
  if (!historyMetadata) {
    return { kind: 'notification', message: input.missingMessage };
  }
  return {
    kind: 'dialog',
    dialog: {
      title: input.title,
      noContentHelper: input.noContentHelper,
      recordId: input.recordId,
      recordModel: input.recordModel,
      versionedFieldName,
      historyMetadata,
    },
  };
}

/** The restore callback (:101-104): update the versioned field with the chosen HTML. */
export function computeHistoryRestoreValues(
  html: string,
  fieldName: string = TODO_HISTORY_FIELD,
): Record<string, string> {
  return { [fieldName]: html };
}

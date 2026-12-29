// Public entry point: pure ports of Odoo 20 project_todo. Implementation lives
// in lib/ and is private (packages/README.md). Views, security, i18n, assets,
// controllers and ORM/DML are not ported; docs/diff/project_todo.md maps every
// method to ported or out of scope.

export type {
  TodoActivityState,
  TodoActivity,
  TodoActivityGroup,
  TodoActivitySplitInput,
  TodoActivitySplit,
  TodoActivityGroupDescriptor,
} from './lib/activity-groups';
export { describeTodoActivityGroup, splitTodoActivities } from './lib/activity-groups';

export type {
  OnboardingTodoUser,
  OnboardingTodoValues,
  BuildOnboardingTodoInput,
} from './lib/onboarding';
export {
  buildOnboardingTodoValues,
  computeOnboardingLang,
  shouldGenerateOnboardingTodo,
} from './lib/onboarding';

export type {
  MailActivityTodoCreateField,
  TodoActivityDefaults,
  TodoActivityCreateInput,
  TodoCreateValues,
  ActivityCreateValues,
  TodoActivityNotification,
} from './lib/todo-activity-wizard';
export {
  buildTodoActivityNotification,
  computeActivityCreateValues,
  computeTodoActivityDefaults,
  computeTodoCreateValues,
  MAIL_ACTIVITY_TODO_CREATE_FIELDS,
} from './lib/todo-activity-wizard';

export type { TodoStateValue } from './lib/todo-done-checkmark';
export {
  computeTodoIsDone,
  computeTodoNotDoneState,
  computeTodoToggledValue,
  shouldReloadTodoDoneState,
  shouldUseStateSelectionUpdate,
  TODO_DONE_CHECKMARK_EXTRA_PROPS,
} from './lib/todo-done-checkmark';

export type {
  TodoActionMenuItem,
  TodoActionMenuItems,
  TodoActionMenuResult,
  TodoFormMenuOptions,
} from './lib/todo-menus';
export {
  filterTodoFormActionMenu,
  filterTodoListActionMenu,
  TODO_FORM_ACTION_KEYS,
  TODO_FORM_COG_MENU_KEYS,
  TODO_LIST_ACTION_KEYS,
} from './lib/todo-menus';

export type { ActionStackEntry, ChatterToggleResult } from './lib/todo-chatter';
export {
  applyChatterPanelToggle,
  canExpandHtmlField,
  computeChatterToggle,
  computeSizeToExpandHtmlField,
  isFromActivityView,
  parseChatterOpenedStorage,
  shouldToggleChatterOnEffect,
  shouldToggleChatterOnMount,
  TODO_CHATTER_PANEL,
  TODO_HTML_EXPAND_SIZES,
} from './lib/todo-chatter';

export type {
  TodoHistoryDialogDescriptor,
  TodoHistoryPlan,
  TodoHistoryPlanInput,
} from './lib/todo-history';
export {
  computeHistoryRestoreValues,
  getTodoHistoryMetadata,
  hasTodoHistory,
  planTodoHistoryDialog,
  TODO_HISTORY_ACTION,
  TODO_HISTORY_FIELD,
} from './lib/todo-history';

export {
  computeTodoShareTargetContext,
  computeTodoShareTargetState,
  TODO_SHARE_TARGET,
  TODO_SHARE_TARGET_FORM_VIEW_REF,
} from './lib/todo-share-target';

export type { TodoActivityMenuGroup, TodoWizardDialogValues } from './lib/todo-activity-menu';
export {
  buildTodoWizardCreateValues,
  buildTodoWizardDialog,
  isTodoActivityGroup,
  selectAvailableViews,
  shouldLoadTodoViews,
  TODO_ACTIVITY_COMMAND,
} from './lib/todo-activity-menu';

export type {
  ConvertToTaskAction,
  NotifyRecipientGroup,
  TodoMainView,
  TodoMainViewType,
  TodoTaskCreateValues,
} from './lib/task-todo';
export {
  applyTodoRecipientGroups,
  buildConvertToTaskAction,
  computeConvertedTaskCompanyId,
  computeTodoTaskName,
  resolveTodoViewIds,
  TODO_MAIN_VIEWS,
} from './lib/task-todo';

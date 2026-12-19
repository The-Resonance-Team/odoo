// Pure port of data_recycle.model computes, constraint, onchange and action
// context decisions.
// Source: odoo-old/addons/data_recycle/models/data_recycle_model.py
// (pinned 67611077d3ee):
//   _check_recycle_action       :77-81
//   _onchange_recycle_mode      :83-92
//   _compute_domain             :94-96
//   _compute_name               :98-103
//   write                       :227-230
//   open_records                :232-236
//   action_recycle_records      :238-242
//   refresh_recycle_records     :244-260
// The ORM writes, the xml-id lookup and the action opening stay in the caller.

export interface RecycleModelNameInput {
  readonly name?: string | null;
  /** res_model_id.name, the ir.model label. */
  readonly resModelName?: string | null;
}

/** _compute_name (:98-103): an unset name takes the model label, else ''. */
export function computeRecycleModelName(input: RecycleModelNameInput): string {
  if (input.name) {
    return input.name;
  }
  return input.resModelName ?? '';
}

/** _compute_domain (:94-96): the filter always resets to the empty domain. */
export function computeRecycleDomain(): string {
  return '[]';
}

export interface RecycleActionCheckInput {
  /** data_recycle.model.recycle_action. */
  readonly recycleAction: string;
  /** Whether the recycled model has an 'active' field. */
  readonly hasActiveField: boolean;
}

/** _check_recycle_action (:77-81): archiving needs the model's active field. */
export function checkRecycleAction(input: RecycleActionCheckInput): string | null {
  if (input.recycleAction === 'archive' && !input.hasActiveField) {
    return "This model doesn't manage archived records. Only deletion is possible.";
  }
  return null;
}

export interface RecycleModeWarning {
  readonly title: string;
  readonly message: string;
}

/** _onchange_recycle_mode (:83-92): automatic mode warns before running. */
export function onchangeRecycleMode(recycleMode: string): RecycleModeWarning | null {
  if (recycleMode !== 'automatic') {
    return null;
  }
  return {
    title: 'Automatic Mode',
    message:
      'When enabling automatic mode your rules will run periodically without manual validation. ' +
      'Please note that these changes are permanent and cannot be reversed.',
  };
}

/** write (:227-230): deactivating a rule drops its suggestions first. */
export function shouldUnlinkRecycleRecordsOnWrite(values: {
  readonly active?: boolean | null;
}): boolean {
  return 'active' in values && !values.active;
}

/** open_records (:232-236): the action context with the rule preselected. */
export function buildOpenRecordsContext(
  actionContext: Readonly<Record<string, unknown>>,
  recycleModelId: number,
): Record<string, unknown> {
  return { ...actionContext, searchpanel_default_recycle_model_id: recycleModelId };
}

export interface RefreshRecycleActionInput {
  /** `literal_eval(action['context'])`, already parsed by the caller. */
  readonly actionContext?: Readonly<Record<string, unknown>> | null;
  /** `env.context.get('recycle_model_id')`. */
  readonly recycleModelId?: number | null;
}

export interface RefreshRecycleActionPlan {
  readonly context: Record<string, unknown>;
  readonly target: 'main';
}

/**
 * refresh_recycle_records (:244-260): keep the selected search panel rule and
 * reopen the action in the main area. A falsy id is not written (:256).
 */
export function planRefreshRecycleAction(
  input: RefreshRecycleActionInput,
): RefreshRecycleActionPlan {
  const context: Record<string, unknown> = { ...(input.actionContext ?? {}) };
  if (input.recycleModelId) {
    context.searchpanel_default_recycle_model_id = input.recycleModelId;
  }
  return { context, target: 'main' };
}

/** action_recycle_records (:238-242): manual mode opens the suggestions. */
export function shouldOpenRecordsAfterRecycle(recycleMode: string): boolean {
  return recycleMode === 'manual';
}

/** Field defaults of data_recycle.model (:24-70). */
export const RECYCLE_MODEL_DEFAULTS = {
  recycleMode: 'manual',
  recycleAction: 'unlink',
  timeFieldDelta: 1,
  timeFieldDeltaUnit: 'months',
  notifyFrequency: 1,
  notifyFrequencyPeriod: 'weeks',
} as const;

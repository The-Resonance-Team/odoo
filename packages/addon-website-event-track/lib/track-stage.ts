// Pure ports of event.track stage behavior.
// Source: odoo-old/addons/website_event_track/models/event_track.py and
// event_track_stage.py (pinned 67611077d3ee):
//   _get_default_stage_id    event_track.py:42-45
//   _compute_kanban_state_label  event_track.py:187-196
//   _synchronize_with_stage      event_track.py:489-495
//   _compute_is_visible_in_agenda event_track_stage.py:36-42
//   _compute_is_fully_accessible event_track_stage.py:44-48
// Like Odoo, a compute that assigns nothing keeps the current value; the
// functions return `undefined` for "no assignment" and the caller keeps it.

/**
 * Stage field defaults (event_track_stage.py:13, 21-23): sequence 1 and the
 * three kanban legends. Translations are not ported.
 */
export const EVENT_TRACK_STAGE_DEFAULTS = {
  sequence: 1,
  legendBlocked: 'Blocked',
  legendDone: 'Ready for Next Stage',
  legendNormal: 'In Progress',
} as const;

/**
 * `write` (event_track.py:478-487): changing the stage without an explicit
 * kanban state resets it to normal. The caller merges this into its values.
 */
export function resetKanbanStateOnStageChange(input: {
  readonly stageIdInValues: boolean;
  readonly kanbanStateInValues: boolean;
}): 'normal' | undefined {
  if (input.stageIdInValues && !input.kanbanStateInValues) return 'normal';
  return undefined;
}

/** `_get_default_stage_id` (:42-45): the first stage of the model order. */
export function defaultStageId(stages: readonly { readonly id: number }[]): number | false {
  return stages[0]?.id ?? false;
}

export interface KanbanLegend {
  readonly legendNormal: string | null;
  readonly legendBlocked: string | null;
  readonly legendDone: string | null;
}

export interface KanbanStateLabelInput {
  readonly kanbanState: 'normal' | 'done' | 'blocked';
  readonly stage: KanbanLegend;
}

/**
 * `_compute_kanban_state_label` (:187-196): normal takes the grey legend,
 * blocked the red one, and anything else (done) the green one.
 */
export function computeKanbanStateLabel({
  kanbanState,
  stage,
}: KanbanStateLabelInput): string | null {
  if (kanbanState === 'normal') return stage.legendNormal;
  if (kanbanState === 'blocked') return stage.legendBlocked;
  return stage.legendDone;
}

export interface SynchronizeStageInput {
  readonly stageIsFullyAccessible: boolean;
  readonly stageIsCancel: boolean;
}

/**
 * `_synchronize_with_stage` (:489-495): a fully accessible stage publishes,
 * a cancelled stage unpublishes, and any other stage changes nothing.
 */
export function synchronizeWithStage({
  stageIsFullyAccessible,
  stageIsCancel,
}: SynchronizeStageInput): boolean | undefined {
  if (stageIsFullyAccessible) return true;
  if (stageIsCancel) return false;
  return undefined;
}

export interface AgendaVisibilityInput {
  readonly isCancel: boolean;
  readonly isFullyAccessible: boolean;
  readonly current: boolean;
}

/**
 * `_compute_is_visible_in_agenda` (event_track_stage.py:36-42): a cancelled
 * stage is hidden, a fully accessible one is visible, otherwise unchanged.
 */
export function computeIsVisibleInAgenda({
  isCancel,
  isFullyAccessible,
  current,
}: AgendaVisibilityInput): boolean {
  if (isCancel) return false;
  if (isFullyAccessible) return true;
  return current;
}

export interface FullyAccessibleInput {
  readonly isCancel: boolean;
  readonly isVisibleInAgenda: boolean;
  readonly current: boolean;
}

/**
 * `_compute_is_fully_accessible` (event_track_stage.py:44-48): cancelling or
 * hiding a stage makes it not fully accessible; otherwise unchanged.
 */
export function computeIsFullyAccessible({
  isCancel,
  isVisibleInAgenda,
  current,
}: FullyAccessibleInput): boolean {
  if (isCancel || !isVisibleInAgenda) return false;
  return current;
}

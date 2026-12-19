// Pure ports of the execution decisions of Odoo 20 base_automation
// (base_automation.py, pinned 67611077d3ee):
//   _has_trigger_onchange :475-479
//   write update decisions:491-503 (CRITICAL_FIELDS / RANGE_FIELDS :114-116)
//   _process              :759-823
//   _check_trigger_fields :825-842
// The server action execution, the ORM writes and the logging are the
// caller's.

import type { Domain } from './domain';

export const CRITICAL_FIELDS: readonly string[] = [
  'model_id',
  'active',
  'trigger',
  'on_change_field_ids',
];

export const RANGE_FIELDS: readonly string[] = ['trg_date_range', 'trg_date_range_type'];

export interface UpdateKinds {
  readonly cron: boolean;
  readonly registry: boolean;
}

/** create and unlink always update both the cron and the registry hooks. */
export const FULL_UPDATE: UpdateKinds = { cron: true, registry: true };

/**
 * write (:491-503): a critical field updates the cron and the registry, a
 * range field only the cron; everything else updates neither.
 */
export function updateKindsForChangedFields(changedFields: readonly string[]): UpdateKinds {
  const changed = new Set(changedFields);
  if (CRITICAL_FIELDS.some((field) => changed.has(field))) {
    return FULL_UPDATE;
  }
  if (RANGE_FIELDS.some((field) => changed.has(field))) {
    return { cron: true, registry: false };
  }
  return { cron: false, registry: false };
}

export interface OnchangeRule {
  readonly active: boolean;
  readonly trigger: string;
  readonly onchangeFieldCount: number;
}

/**
 * _has_trigger_onchange (:475-479): whether any active on_change rule watches
 * fields; such a rule makes the template cache be invalidated.
 */
export function hasTriggerOnchange(rules: readonly OnchangeRule[]): boolean {
  return rules.some(
    (rule) => rule.active && rule.trigger === 'on_change' && rule.onchangeFieldCount > 0,
  );
}

/** Python != over the plain values Odoo stores: arrays compare item by item. */
function valuesDiffer(left: unknown, right: unknown): boolean {
  if (left instanceof Date && right instanceof Date) {
    return left.getTime() !== right.getTime();
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length !== right.length || left.some((item, index) => valuesDiffer(item, right[index]))
    );
  }
  return !Object.is(left, right);
}

export interface TriggerFieldCheck {
  /** automation.trigger_field_ids mapped to names. */
  readonly triggerFieldNames: readonly string[];
  /** __action_done old values per record id; null on create. */
  readonly oldValues: ReadonlyMap<number, Readonly<Record<string, unknown>>> | null;
  readonly recordId: number;
  /** The record's current field values, for the watched names. */
  readonly currentValues: Readonly<Record<string, unknown>>;
}

/**
 * _check_trigger_fields (:825-842): without watched fields every field is an
 * implicit trigger; a create (old_values is None) counts every field as
 * modified; on write only a watched field that is present in the old values
 * and whose value changed counts.
 */
export function checkTriggerFields(check: TriggerFieldCheck): boolean {
  if (check.triggerFieldNames.length === 0) {
    return true;
  }
  if (check.oldValues === null) {
    return true;
  }
  const oldValues = check.oldValues.get(check.recordId) ?? {};
  return check.triggerFieldNames.some(
    (name) => name in oldValues && valuesDiffer(check.currentValues[name], oldValues[name]),
  );
}

export interface ProcessInput {
  readonly automationId: number;
  readonly recordIds: readonly number[];
  /**
   * __action_done, keyed by automation id. In feedback mode Odoo mutates the
   * shared context dict in place, so this function mutates `done` too when
   * feedback is true and copies it otherwise.
   */
  readonly done: Map<number, readonly number[]>;
  readonly feedback: boolean;
  readonly checkTriggerFields: (recordId: number) => boolean;
}

export interface ProcessPlan {
  /** The records that pass the watched-field check. */
  readonly recordIds: readonly number[];
  readonly done: Map<number, readonly number[]>;
}

/**
 * _process (:759-823): records already done for this rule are removed, an
 * empty set stops, the remaining records are marked done before the
 * watched-field check runs (so nested automations do not re-enter), and the
 * final done value keeps only the records that passed it.
 * Returns undefined when nothing is left to process.
 */
export function planAutomationProcess(input: ProcessInput): ProcessPlan | undefined {
  const recordsDone = input.done.get(input.automationId) ?? [];
  const remaining = input.recordIds.filter((id) => !recordsDone.includes(id));
  if (remaining.length === 0) {
    return undefined;
  }
  const done = input.feedback ? input.done : new Map(input.done);
  done.set(input.automationId, [...recordsDone, ...remaining]);
  const recordIds = remaining.filter(input.checkTriggerFields);
  done.set(input.automationId, [...recordsDone, ...recordIds]);
  return { recordIds, done };
}

export interface ExecutionStep {
  readonly actionId: number;
  readonly recordId: number;
}

/**
 * _process action loop (:795-821): actions run in action_server_ids order, and
 * each action runs once per processed record in record order.
 */
export function executionOrder(
  actionIds: readonly number[],
  recordIds: readonly number[],
): readonly ExecutionStep[] {
  const steps: ExecutionStep[] = [];
  for (const actionId of actionIds) {
    for (const recordId of recordIds) {
      steps.push({ actionId, recordId });
    }
  }
  return steps;
}

export interface ActionModelRef {
  readonly id: number;
  readonly modelId: number | false;
}

/**
 * _compute_action_server_ids (:312-321): when a rule has a model, its child
 * actions targeting another model are unlinked. The caller turns the ids into
 * (3, id) commands.
 */
export function actionServerIdsToRemove(
  ruleModelId: number | false,
  actions: readonly ActionModelRef[],
): readonly number[] {
  if (!ruleModelId) {
    return [];
  }
  return actions.filter((action) => action.modelId !== ruleModelId).map((action) => action.id);
}

export interface FilterDecision {
  /** The domain is evaluated only when set and there are records. */
  readonly apply: boolean;
  /** The records get the __action_feedback context while the domain runs. */
  readonly feedback: boolean;
  /** The evaluated domain, False when unset (Odoo's None for post). */
  readonly domain: Domain | false;
}

/**
 * _filter_pre / _filter_post_export_domain (:721-747): the decision around
 * safe_eval. `domain` is the already evaluated domain; false stands for the
 * empty Char value. An empty domain list still applies (the Char was non-empty).
 * The actual record filtering and the context flag are the caller's.
 */
export function planFilter(
  domain: Domain | false,
  recordCount: number,
  feedback: boolean,
): FilterDecision {
  const apply = Boolean(domain) && recordCount > 0;
  return { apply, feedback: apply ? feedback : false, domain };
}

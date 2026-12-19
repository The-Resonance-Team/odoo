// Pure ports of the validation decisions of Odoo 20 base_automation
// (base_automation.py, pinned 67611077d3ee):
//   _check_trigger             :155-163
//   _check_action_server_model :259-270
//   _check_time_trigger        :284-288
//   _check_trigger_state       :290-310
//   _onchange_trigger_or_actions :448-473
// and of ir_actions_server.py:
//   _get_warning_messages      :26-38
// The functions return message descriptors: the caller owns the translated
// text, the ValidationError and the onchange warning dicts.

import { isMailTrigger, isTimeTrigger, type AutomationTrigger } from './triggers';

/** Action states that cannot run on a deleted record (:302-310). */
export const MAIL_ACTION_STATES: readonly string[] = ['mail_post', 'followers', 'next_activity'];

export interface MailTriggerCheck {
  readonly trigger: AutomationTrigger;
  readonly modelIsMailThread: boolean;
  readonly modelName: string;
}

export type MailTriggerViolation = {
  readonly kind: 'mail-trigger-needs-mail-thread';
  readonly modelName: string;
};

/**
 * _check_trigger (:155-163): a mail trigger needs a model with the discussion
 * feature.
 */
export function checkMailTrigger(input: MailTriggerCheck): MailTriggerViolation | null {
  if (isMailTrigger(input.trigger) && !input.modelIsMailThread) {
    return { kind: 'mail-trigger-needs-mail-thread', modelName: input.modelName };
  }
  return null;
}

export interface TimeTriggerCheck {
  readonly trigger: AutomationTrigger;
  readonly range: number | false;
}

export type TimeTriggerViolation = { readonly kind: 'time-trigger-negative-delay' };

/**
 * _check_time_trigger (:284-288): a time trigger cannot have a negative delay;
 * the mode negates it instead.
 */
export function checkTimeTrigger(input: TimeTriggerCheck): TimeTriggerViolation | null {
  if (isTimeTrigger(input.trigger) && (input.range || 0) < 0) {
    return { kind: 'time-trigger-negative-delay' };
  }
  return null;
}

export interface ActionModel {
  readonly name: string;
  readonly modelId: number | false;
}

export type ActionModelViolation = {
  readonly kind: 'action-model-mismatch';
  readonly names: readonly string[];
};

/**
 * _check_action_server_model (:259-270): every child action must target the
 * rule's model.
 */
export function checkActionServerModel(
  ruleModelId: number | false,
  actions: readonly ActionModel[],
): ActionModelViolation | null {
  const failing = actions.filter((action) => action.modelId !== ruleModelId);
  if (failing.length === 0) {
    return null;
  }
  return { kind: 'action-model-mismatch', names: failing.map((action) => action.name) };
}

export interface ChildAction {
  readonly name: string;
  readonly state: string;
  /** ir.actions.server.warning is set (a computed warning message). */
  readonly warning: boolean;
}

export type TriggerStateViolation =
  | { readonly kind: 'action-warnings'; readonly names: readonly string[] }
  | { readonly kind: 'on-change-requires-code'; readonly names: readonly string[] }
  | { readonly kind: 'on-unlink-mail-actions'; readonly names: readonly string[] };

/**
 * _check_trigger_state (:290-310): the first failing check, in Odoo's order:
 * a child action with a warning always blocks; on_change only accepts code
 * actions; on_unlink refuses mail, follower and activity actions.
 */
export function checkTriggerState(
  trigger: AutomationTrigger,
  actions: readonly ChildAction[],
): TriggerStateViolation | null {
  const warningActions = actions.filter((action) => action.warning);
  if (warningActions.length > 0) {
    return { kind: 'action-warnings', names: warningActions.map((action) => action.name) };
  }
  const noCodeActions = actions.filter((action) => action.state !== 'code');
  if (trigger === 'on_change' && noCodeActions.length > 0) {
    return { kind: 'on-change-requires-code', names: noCodeActions.map((action) => action.name) };
  }
  const mailActions = actions.filter((action) => MAIL_ACTION_STATES.includes(action.state));
  if (trigger === 'on_unlink' && mailActions.length > 0) {
    return { kind: 'on-unlink-mail-actions', names: mailActions.map((action) => action.name) };
  }
  return null;
}

export type TriggerOnchangeWarning =
  | { readonly kind: 'on-change-requires-code' }
  | { readonly kind: 'on-unlink-mail-actions' };

/**
 * _onchange_trigger_or_actions (:448-473): the same two trigger/action
 * incompatibilities as warnings; the on_change one wins when both apply.
 */
export function onchangeTriggerWarning(
  trigger: AutomationTrigger,
  actionStates: readonly string[],
): TriggerOnchangeWarning | null {
  if (trigger === 'on_change' && actionStates.some((state) => state !== 'code')) {
    return { kind: 'on-change-requires-code' };
  }
  if (trigger === 'on_unlink' && actionStates.some((state) => MAIL_ACTION_STATES.includes(state))) {
    return { kind: 'on-unlink-mail-actions' };
  }
  return null;
}

// Pure ports of the base_automation extensions of Odoo 20 ir.actions.server
// (ir_actions_server.py, pinned 67611077d3ee):
//   usage selection_add   :14-17
//   _warning_depends      :19-24
//   _get_warning_messages :26-38
//   _get_children_domain  :40-43
//   _compute_available_model_ids :45-52
//   action_open_automation       :63-71
// plus base_automation.py _compute_url :272-278.
// The action storage, the eval context and the web client action are the
// caller's.

import type { Domain, DomainLeaf } from './domain';

/** The extra ir.actions.server usage added by the addon (:14-17). */
export const AUTOMATION_ACTION_USAGE = 'base_automation';

/** The fields added to _warning_depends (:19-24). */
export const AUTOMATION_WARNING_DEPENDS: readonly string[] = ['model_id', 'base_automation_id'];

/** _warning_depends: the super dependencies plus the automation ones. */
export function automationWarningDepends(superDepends: readonly string[]): readonly string[] {
  return [...superDepends, ...AUTOMATION_WARNING_DEPENDS];
}

export interface ActionModelWarningInput {
  readonly baseAutomationId: number | false;
  readonly modelId: number | false;
  /** base_automation_id.model_id */
  readonly ruleModelId: number | false;
  readonly actionName: string;
  readonly ruleName: string;
}

export type ActionWarning = {
  readonly kind: 'action-model-mismatch';
  readonly actionName: string;
  readonly ruleName: string;
};

/**
 * _get_warning_messages (:26-38): beyond the super warnings, an action linked
 * to a rule whose model differs from the action model warns.
 */
export function automationModelMismatchWarning(
  input: ActionModelWarningInput,
): ActionWarning | null {
  if (input.baseAutomationId && input.modelId !== input.ruleModelId) {
    return {
      kind: 'action-model-mismatch',
      actionName: input.actionName,
      ruleName: input.ruleName,
    };
  }
  return null;
}

/** The leaf that keeps multi actions from linking automation actions (:40-43). */
export const AUTOMATION_CHILD_LEAF: DomainLeaf = ['base_automation_id', '=', false];

/**
 * _get_children_domain (:40-43): super()._get_children_domain() & the leaf.
 * The base domain (odoo/addons/base/models/ir_actions.py:797-804) is a flat
 * conjunction, so appending the leaf is exactly Domain.__and__.
 */
export function getChildrenDomain(superDomain: Domain): Domain {
  return [...superDomain, AUTOMATION_CHILD_LEAF];
}

export interface AvailableModelInput {
  /** The super compute's models: every model readable by the user. */
  readonly superModelIds: readonly number[];
  readonly usage: string;
  /** base_automation_id.model_id, false when the rule is unset. */
  readonly ruleModelId: number | false;
}

/**
 * _compute_available_model_ids (:45-52): a rule-based action is limited to
 * its rule's model, and to nothing when that model is not in the super set.
 */
export function computeAvailableModelIds(input: AvailableModelInput): readonly number[] {
  if (input.usage !== AUTOMATION_ACTION_USAGE) {
    return input.superModelIds;
  }
  return input.ruleModelId && input.superModelIds.includes(input.ruleModelId)
    ? [input.ruleModelId]
    : [];
}

export interface AutomationUrlInput {
  readonly trigger: string;
  readonly baseUrl: string;
  readonly webhookUuid: string;
}

/**
 * _compute_url (base_automation.py:272-278): the webhook URL, empty for every
 * other trigger.
 */
export function computeAutomationUrl(input: AutomationUrlInput): string {
  if (input.trigger !== 'on_webhook') {
    return '';
  }
  return `${input.baseUrl}/web/hook/${input.webhookUuid}`;
}

export interface AutomationAction {
  readonly type: 'ir.actions.act_window';
  readonly target: 'current';
  readonly views: readonly (readonly [false, 'form'])[];
  readonly resModel: string;
  readonly resId: number;
}

/**
 * action_open_automation (:63-71): the window action opening the rule, also
 * delegated to by ir.cron.action_open_automation (:74-78).
 */
export function openAutomationAction(
  automationModel: string,
  automationId: number,
): AutomationAction {
  return {
    type: 'ir.actions.act_window',
    target: 'current',
    views: [[false, 'form']],
    resModel: automationModel,
    resId: automationId,
  };
}

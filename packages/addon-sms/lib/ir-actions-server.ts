// Pure ports of the ir.actions.server SMS extension.
// Source: odoo-old/addons/sms/models/ir_actions_server.py (pinned
// 67611077d3ee):
// - _name_depends               :22-23
// - _generate_action_name       :25-29
// - _compute_available_model_ids :31-38
// - _compute_sms_template_id    :40-47
// - _warning_depends            :49-55
// - _get_warning_messages       :57-71
// - _run_action_sms_multi       :73-90
// The computes, the sms.composer creation and action_send_sms are ORM side
// effects; these functions return the decision values.

/** `_name_depends` (ir_actions_server.py:22-23): the base fields plus the template. */
export function smsNameDepends(base: readonly string[]): string[] {
  return [...base, 'sms_template_id'];
}

/**
 * `_generate_action_name` (ir_actions_server.py:25-29): an SMS action with a
 * template is named after it; null means the base action name applies.
 */
export function generateSmsActionName(
  state: string,
  templateName: string | null | undefined,
): string | null {
  if (state === 'sms' && templateName) {
    return `Send ${templateName}`;
  }
  return null;
}

export interface SmsActionModel {
  readonly isMailThread: boolean;
  readonly transient: boolean;
}

/**
 * `_compute_available_model_ids` (ir_actions_server.py:31-38): SMS actions
 * are available on non-transient mail-thread models.
 */
export function isSmsAvailableModel(model: SmsActionModel): boolean {
  return model.isMailThread && !model.transient;
}

/**
 * `_compute_sms_template_id` (ir_actions_server.py:40-47): the template is
 * reset when the action is not an SMS action or the template belongs to
 * another model.
 */
export function shouldResetSmsTemplate(
  state: string,
  actionModelId: number | null,
  templateModelId: number | null,
): boolean {
  return state !== 'sms' || actionModelId !== templateModelId;
}

/** `_warning_depends` (ir_actions_server.py:49-55). */
export function smsWarningDepends(base: readonly string[]): string[] {
  return [...base, 'model_id', 'state', 'sms_template_id'];
}

export interface SmsActionWarningInput {
  readonly state: string;
  readonly actionName: string;
  readonly modelTransient: boolean;
  readonly modelIsMailThread: boolean;
  readonly actionModelId: number | null;
  /** Whether `sms_template_id` is set; its model can be empty. */
  readonly hasTemplate: boolean;
  readonly templateModelId: number | null;
}

/**
 * `_get_warning_messages` (ir_actions_server.py:57-71): the SMS warnings,
 * after the base ones. A template whose model differs from the action's
 * warns, including a template without a model when the action has one.
 */
export function getSmsActionWarnings(input: SmsActionWarningInput): string[] {
  const warnings: string[] = [];
  if (input.state !== 'sms') {
    return warnings;
  }
  if (input.modelTransient || !input.modelIsMailThread) {
    warnings.push('Sending SMS can only be done on a not transient mail.thread model');
  }
  if (input.hasTemplate && input.templateModelId !== input.actionModelId) {
    warnings.push(`SMS template model of ${input.actionName} does not match action model.`);
  }
  return warnings;
}

export interface SmsComposerContextDefaults {
  readonly default_res_model: string;
  readonly default_res_ids: readonly number[];
  readonly default_composition_mode: 'comment';
  readonly default_template_id: number;
  readonly default_mass_keep_log: true;
}

export interface SmsActionRunInput {
  readonly templateId: number | null;
  readonly isRecompute: boolean;
  /** `records._name` of the evaluated recordset. */
  readonly recordsModel: string | null;
  readonly recordIds: readonly number[];
}

/**
 * `_run_action_sms_multi` (ir_actions_server.py:73-90): no run without a
 * template, during a recompute, or without records; otherwise the context
 * defaults used to create the sms.composer.
 */
export function planSmsActionRun(input: SmsActionRunInput): SmsComposerContextDefaults | null {
  if (input.templateId === null || input.isRecompute) {
    return null;
  }
  if (!input.recordsModel || input.recordIds.length === 0) {
    return null;
  }
  return {
    default_res_model: input.recordsModel,
    default_res_ids: [...input.recordIds],
    default_composition_mode: 'comment',
    default_template_id: input.templateId,
    default_mass_keep_log: true,
  };
}

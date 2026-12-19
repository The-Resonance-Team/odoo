// Pure port of the crm_sms SMS composer actions on crm.lead.
// Source: odoo-old/addons/crm_sms/views/crm_lead_views.xml (pinned
// 67611077d3ee):
//   crm_lead_act_window_sms_composer_single :4-16 (context :9-13)
//   crm_lead_act_window_sms_composer_multi  :17-28 (context :22-25)
// The actions are ir.actions.act_window records; their context is a Python
// literal evaluated with the active ids. The port builds that context and
// applies it to an action dict. Opening the action and creating the
// sms.composer stay in the caller.

/**
 * The context of `crm_lead_act_window_sms_composer_single` (:9-13): mass
 * composition, keep the log note, and the selected lead ids. Odoo writes
 * `default_res_ids: active_ids`; the composer's `res_ids` Char field stores
 * the list as text (str() on write, literal_eval on read), so ids stay plain
 * numbers like addon-sms's SmsComposerContextDefaults.
 */
export interface CrmLeadSmsComposerMassContext {
  readonly default_composition_mode: 'mass';
  readonly default_mass_keep_log: true;
  readonly default_res_ids: readonly number[];
}

/**
 * The context of `crm_lead_act_window_sms_composer_multi` (:22-25): comment
 * composition on the one active lead. `default_res_id` feeds the composer's
 * Integer `res_id` field.
 */
export interface CrmLeadSmsComposerCommentContext {
  readonly default_composition_mode: 'comment';
  readonly default_res_id: number;
}

/** The mass action dict with its context evaluated for the active ids. */
export interface CrmLeadSmsComposerMassAction extends Readonly<Record<string, unknown>> {
  readonly context: CrmLeadSmsComposerMassContext;
}

/** The comment action dict with its context evaluated for the active lead. */
export interface CrmLeadSmsComposerCommentAction extends Readonly<Record<string, unknown>> {
  readonly context: CrmLeadSmsComposerCommentContext;
}

/**
 * The mass context (:10-12): mass composition, keep the log note and the
 * selected ids. `active_ids` is the client's list, so it is copied rather
 * than aliased.
 */
export function buildCrmLeadSmsComposerMassContext(
  activeIds: readonly number[],
): CrmLeadSmsComposerMassContext {
  return {
    default_composition_mode: 'mass',
    default_mass_keep_log: true,
    default_res_ids: [...activeIds],
  };
}

/** The comment context (:23-24): comment composition on one lead id. */
export function buildCrmLeadSmsComposerCommentContext(
  activeId: number,
): CrmLeadSmsComposerCommentContext {
  return {
    default_composition_mode: 'comment',
    default_res_id: activeId,
  };
}

/**
 * `crm_lead_act_window_sms_composer_single` with its context evaluated for
 * `activeIds` (:4-16). `baseAction` is the stored action record (name,
 * res_model, view_mode, target, binding_model_id, binding_view_types, ...);
 * the port returns a new dict with `context` replaced, as the client
 * evaluates the context field.
 */
export function planCrmLeadSmsComposerMassAction(
  baseAction: Readonly<Record<string, unknown>>,
  activeIds: readonly number[],
): CrmLeadSmsComposerMassAction {
  return { ...baseAction, context: buildCrmLeadSmsComposerMassContext(activeIds) };
}

/**
 * `crm_lead_act_window_sms_composer_multi` with its context evaluated for
 * `activeId` (:17-28). The stored action fields are kept and `context` is
 * replaced.
 */
export function planCrmLeadSmsComposerCommentAction(
  baseAction: Readonly<Record<string, unknown>>,
  activeId: number,
): CrmLeadSmsComposerCommentAction {
  return { ...baseAction, context: buildCrmLeadSmsComposerCommentContext(activeId) };
}

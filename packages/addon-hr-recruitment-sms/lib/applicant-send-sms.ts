// Pure port of the hr_recruitment_sms hr.applicant extension.
// Source: odoo-old/addons/hr_recruitment_sms/models/hr_applicant.py (pinned
// 67611077d3ee)
//   action_send_sms :9-16
// The _for_xml_id lookup of sms.sms_composer_action_form (:10) reads an
// ir.actions.act_window record: the base action is an input and the port
// returns it with the context replaced. The composer reads the context
// defaults (:11-15); sending the SMS stays in the caller.

/**
 * The context `action_send_sms` puts on the composer action (:11-15). Odoo
 * assigns the whole dict, so any context the action record carried is gone.
 * `default_res_ids` is the JSON-facing list Odoo stores in the composer's
 * `res_ids` Char field (str() on write, literal_eval on read), so ids stay
 * plain numbers like addon-sms's SmsComposerContextDefaults.
 */
export interface ApplicantSendSmsContext {
  readonly default_composition_mode: 'mass';
  readonly default_mass_keep_log: true;
  readonly default_res_ids: readonly number[];
}

/** The action dict `_for_xml_id` returned, with the composer context. */
export interface SmsComposerAction extends Readonly<Record<string, unknown>> {
  readonly context: ApplicantSendSmsContext;
}

/**
 * `action_send_sms` context (:11-15): mass composition, keep the log note,
 * and the applicant ids. The list is copied like `self.ids` returns a new
 * list.
 */
export function buildApplicantSendSmsContext(
  applicantIds: readonly number[],
): ApplicantSendSmsContext {
  return {
    default_composition_mode: 'mass',
    default_mass_keep_log: true,
    default_res_ids: [...applicantIds],
  };
}

/**
 * `action_send_sms` (:9-16): the sms composer form action with its context
 * replaced by the applicant defaults. `baseAction` is the
 * `sms.sms_composer_action_form` record as `_for_xml_id` reads it
 * (name, res_model, view_mode, target, ...); Odoo mutates that dict in place
 * (:11), the port returns a new one.
 */
export function planApplicantSendSmsAction(
  baseAction: Readonly<Record<string, unknown>>,
  applicantIds: readonly number[],
): SmsComposerAction {
  return { ...baseAction, context: buildApplicantSendSmsContext(applicantIds) };
}

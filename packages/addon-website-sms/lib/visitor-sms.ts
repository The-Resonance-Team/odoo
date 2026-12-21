// Pure port of the website_sms website.visitor extension.
// Source: odoo-old/addons/website_sms/models/website_visitor.py (pinned
// 67611077d3ee):
//   _check_for_sms_composer       :11-15
//   _prepare_sms_composer_context :17-23
//   action_send_sms               :25-40
// The visitor's `mobile` compute lives in the website addon and the
// sms.composer in the sms addon; opening the action, the ORM and raising the
// errors stay in the caller.

/** The visitor values the SMS composer methods read (:15, :20). */
export interface WebsiteVisitorSmsRecord {
  /** website.visitor id, used by the `ensure_one` message (:26). */
  readonly id: bigint;
  /** partner_id.id; null when there is no partner (Odoo False). */
  readonly partnerId: bigint | null;
  /** partner_id.phone; an unset Char is false, null or undefined. */
  readonly partnerPhone: string | false | null | undefined;
}

/**
 * `_check_for_sms_composer` (website_visitor.py:11-15): the composer opens only
 * when the visitor's partner has a phone number (`bool(self.partner_id.phone)`
 * :15). This is the Python bool of a Char: the empty string is false, and any
 * other string, blanks included, is true.
 */
export function checkForSmsComposer(partnerPhone: string | false | null | undefined): boolean {
  return Boolean(partnerPhone);
}

/** The composer defaults `_prepare_sms_composer_context` builds (:17-23). */
export interface SmsComposerContext {
  readonly default_res_model: 'res.partner';
  /** partner_id.id as the composer's Integer res_id; null is Odoo False. */
  readonly default_res_id: number | null;
  readonly default_composition_mode: 'comment';
  readonly default_number_field_name: 'phone';
}

/**
 * `_prepare_sms_composer_context` (:17-23): a comment on the visitor's
 * partner, using the partner's `phone` field. `partner_id.id` feeds the
 * composer's Integer `res_id`, so the bigint record id becomes a JSON-facing
 * number (as in addon-hr-recruitment-sms); an empty partner is Odoo's False,
 * null.
 */
export function prepareSmsComposerContext(partnerId: bigint | null): SmsComposerContext {
  return {
    default_res_model: 'res.partner',
    default_res_id: partnerId === null ? null : Number(partnerId),
    default_composition_mode: 'comment',
    default_number_field_name: 'phone',
  };
}

/**
 * The context of the returned action: `dict(self.env.context)` updated with
 * the composer defaults (:31-32), so arbitrary caller keys survive and the
 * four defaults win on conflict.
 */
export interface SendSmsActionContext extends Readonly<Record<string, unknown>> {
  readonly default_res_model: 'res.partner';
  readonly default_res_id: number | null;
  readonly default_composition_mode: 'comment';
  readonly default_number_field_name: 'phone';
}

/** The `ir.actions.act_window` dict `action_send_sms` returns (:33-40). */
export interface SendSmsAction {
  readonly name: 'Send SMS';
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'sms.composer';
  readonly view_mode: 'form';
  readonly context: SendSmsActionContext;
  readonly target: 'new';
}

/** Why `action_send_sms` would not open the composer. */
export type SendSmsActionFailure = 'not-singleton' | 'no-phone';

export type SendSmsActionPlan =
  | { readonly ok: true; readonly action: SendSmsAction }
  | {
      readonly ok: false;
      readonly reason: SendSmsActionFailure;
      readonly message: string;
    };

/** The UserError message of :28, in English (the translation is not ported). */
export const NO_PHONE_MESSAGE =
  'There are no contact and/or no phone or mobile numbers linked to this visitor.';

/** `%s` of a website.visitor recordset, as `ensure_one` prints it. */
function recordsetString(ids: readonly bigint[]): string {
  return `website.visitor(${ids.join(', ')})`;
}

export interface SendSmsActionInput {
  /** The recordset `action_send_sms` runs on; `ensure_one` needs exactly one. */
  readonly visitors: readonly WebsiteVisitorSmsRecord[];
  /** `self.env.context`, copied and then completed by the composer defaults. */
  readonly envContext?: Readonly<Record<string, unknown>>;
}

/**
 * `action_send_sms` (:25-40): a single visitor whose partner has a phone
 * number gives the SMS composer action. `self.ensure_one()` (:26) first
 * rejects zero or several visitors with Odoo's ValueError message, then the
 * missing phone is Odoo's UserError message (:27-28); the port returns either
 * as a failed plan and the caller raises. The action name is the English
 * source string.
 */
export function planSendSmsAction(input: SendSmsActionInput): SendSmsActionPlan {
  if (input.visitors.length !== 1) {
    return {
      ok: false,
      reason: 'not-singleton',
      message: `Expected singleton: ${recordsetString(input.visitors.map((visitor) => visitor.id))}`,
    };
  }
  const visitor = input.visitors[0];
  if (!checkForSmsComposer(visitor.partnerPhone)) {
    return { ok: false, reason: 'no-phone', message: NO_PHONE_MESSAGE };
  }
  const context: SendSmsActionContext = {
    ...(input.envContext ?? {}),
    ...prepareSmsComposerContext(visitor.partnerId),
  };
  return {
    ok: true,
    action: {
      name: 'Send SMS',
      type: 'ir.actions.act_window',
      res_model: 'sms.composer',
      view_mode: 'form',
      context,
      target: 'new',
    },
  };
}

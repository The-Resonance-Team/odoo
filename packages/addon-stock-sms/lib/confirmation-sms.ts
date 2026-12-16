// Pure port of the stock_sms delivery confirmation SMS.
// Source: odoo-old/addons/stock_sms/models/stock_picking.py (pinned
// 67611077d3ee): _send_confirmation_email :46-56.
// The base email confirmation and _message_sms_with_template (template
// rendering, recipients and send) stay in the caller; this function decides
// which picking sends which SMS.

export interface ConfirmationSmsPicking {
  readonly id: bigint;
  /** company_id._get_text_validation('sms'). */
  readonly companyTextValidation: boolean;
  /** picking_type_id.code. */
  readonly pickingTypeCode: string | null;
  /** partner_id.phone; null or '' when unset. */
  readonly partnerPhone: string | null;
  /** partner_id.id. */
  readonly partnerId: bigint | null;
  /** company_id.stock_sms_confirmation_template_id, read as sudo. */
  readonly companySmsTemplateId: bigint | null;
}

export interface ConfirmationSmsOptions {
  /** env.context.get('skip_sms'). */
  readonly skipSms: boolean;
  /** modules.module.current_test. */
  readonly currentTest: boolean;
  /** env.context.get('install_demo'). */
  readonly installDemo: boolean;
}

export interface ConfirmationSmsPlan {
  readonly pickingId: bigint;
  /** The template to render; null when the company has none set. */
  readonly templateId: bigint | null;
  /** partner_ids: the picking partner (empty when it has none). */
  readonly partnerIds: readonly bigint[];
  /** put_in_queue=False: the SMS is sent at once, not queued. */
  readonly putInQueue: false;
}

/**
 * `_send_confirmation_email` (stock_picking.py:46-56): no SMS in test mode, on
 * demo install or with `skip_sms`; then every outgoing picking of an
 * SMS-confirming company whose partner has a phone sends its company template
 * to that partner without queueing. The `super()` email part and the sudo
 * template read are the caller's.
 */
export function planConfirmationSms(
  pickings: readonly ConfirmationSmsPicking[],
  options: ConfirmationSmsOptions,
): ConfirmationSmsPlan[] {
  if (options.skipSms || options.currentTest || options.installDemo) return [];
  return pickings
    .filter(
      (picking) =>
        picking.companyTextValidation &&
        picking.pickingTypeCode === 'outgoing' &&
        Boolean(picking.partnerPhone),
    )
    .map((picking): ConfirmationSmsPlan => ({
      pickingId: picking.id,
      templateId: picking.companySmsTemplateId,
      partnerIds: picking.partnerId === null ? [] : [picking.partnerId],
      putInQueue: false,
    }));
}

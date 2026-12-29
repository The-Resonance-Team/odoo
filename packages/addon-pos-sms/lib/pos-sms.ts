// Pure ports of the pos_sms bridge (Odoo 20, commit 67611077d3ee).
// Source: odoo-old/addons/pos_sms/models/pos_order.py, pos_config.py,
// res_config_settings.py, __init__.py and the data XML.
//
// pos_sms links a POS order to the SMS composer so a receipt can be sent by
// text. The ORM (ensure_one, env/context, create, write, send), the POS
// frontend, the settings view and the template QWeb rendering are the caller's;
// this module only carries the decisions.

export const POS_ORDER_MODEL = 'pos.order';

/** The sms.template shipped by pos_sms (data/sms_data.xml). */
export const POS_SMS_RECEIPT_TEMPLATE_XMLID = 'pos_sms.sms_template_data_point_of_sale';

export const POS_SMS_RECEIPT_TEMPLATE = {
  name: 'POS: Sent Order Confirmation via Text',
  model: POS_ORDER_MODEL,
  body: '{{ object.company_id.name }} : Your order with reference: {{ object.pos_reference }} was processed succesfully with amount {{  object.currency_id.format(object.amount_total) }}. Use {{ object.pos_reference }}  for further reference',
} as const;

/** The main POS config is wired to the receipt template (data/point_of_sale_data.xml). */
export const POS_MAIN_CONFIG_XMLID = 'point_of_sale.pos_config_main';

export interface PosConfigSmsSettings {
  /** pos.config.module_pos_sms (defined by point_of_sale, gated by pos_sms). */
  readonly modulePosSms: boolean;
  /** pos.config.sms_receipt_template_id; null when unset (Odoo False). */
  readonly smsReceiptTemplateId: number | null;
}

/**
 * _get_sms_receipt_template (pos_order.py:7-10): the configured receipt
 * template when SMS is enabled for the config, otherwise False (null).
 * An unset template stays unset.
 */
export function getSmsReceiptTemplateId(config: PosConfigSmsSettings): number | null {
  if (!config.modulePosSms) {
    return null;
  }
  return config.smsReceiptTemplateId;
}

export interface SendPosSmsReceiptInput {
  /** The order id (active_id for the composer context). */
  readonly orderId: number;
  /** The phone number passed to the action; falsy means "no phone". */
  readonly phone: string | null | undefined;
  /**
   * Explicit template id override. When null/undefined, the config template is
   * used. A provided id wins even when module_pos_sms is off, matching Odoo's
   * `template or self._get_sms_receipt_template()`.
   */
  readonly templateId?: number | null;
  readonly config: PosConfigSmsSettings;
}

export interface PosSmsComposerValues {
  readonly composition_mode: 'comment';
  readonly numbers: string;
  readonly recipient_single_number_itf: string;
  readonly template_id: number;
  readonly res_model: 'pos.order';
}

export interface PosSmsComposerContext {
  readonly active_id: number;
}

export interface PosSmsReceiptPlan {
  readonly templateId: number;
  readonly composerContext: PosSmsComposerContext;
  readonly composerValues: PosSmsComposerValues;
  /**
   * action_sent_message_on_sms assigns `self.mobile = phone` before calling
   * `sms_composer.action_send_sms()`.
   */
  readonly mobileToSet: string;
}

/**
 * action_sent_message_on_sms (pos_order.py:12-28): resolve the receipt template
 * (explicit override, else the config template), then build the sms.composer
 * create values and context. Returns null when there is no template or no
 * phone (Odoo returns without sending). ensure_one() and the actual create/send
 * are the caller's.
 */
export function planSendPosSmsReceipt(input: SendPosSmsReceiptInput): PosSmsReceiptPlan | null {
  const templateId = input.templateId || getSmsReceiptTemplateId(input.config);
  if (templateId == null || !input.phone) {
    return null;
  }
  return {
    templateId,
    composerContext: { active_id: input.orderId },
    composerValues: {
      composition_mode: 'comment',
      numbers: input.phone,
      recipient_single_number_itf: input.phone,
      template_id: templateId,
      res_model: POS_ORDER_MODEL,
    },
    mobileToSet: input.phone,
  };
}

export interface PosConfigSmsFlag {
  readonly id: number;
  readonly modulePosSms: boolean;
}

/**
 * uninstall_hook (__init__.py:5-6): configs with module_pos_sms enabled are
 * disabled. The search and the write are the caller's; this returns the ids to
 * clear, preserving input order.
 */
export function planDisablePosSmsOnUninstall(configs: readonly PosConfigSmsFlag[]): number[] {
  return configs.filter((config) => config.modulePosSms).map((config) => config.id);
}

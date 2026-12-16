// Pure ports of the stock_sms stock.picking warning decisions.
// Source: odoo-old/addons/stock_sms/models/stock_picking.py (pinned
// 67611077d3ee):
//   _pre_action_done_hook :10-16
//   _check_warn_sms       :18-29
// The wizard action (:31-44) belongs to the confirm wizard and is out of
// scope: the plan says which pickings open it. stock_sms ships no tests; the
// cases derive from the source.
//
// company_id._get_text_validation('sms') is stock's predicate
// (odoo-old/addons/stock/models/res_company.py:235-237): stock_text_confirmation
// and stock_confirmation_type == 'sms'. It is a caller input here.

export interface WarnSmsPicking {
  readonly id: bigint;
  /** company_id._get_text_validation('sms'). */
  readonly companyTextValidation: boolean;
  /** picking_type_id.code; null when the picking has no type. */
  readonly pickingTypeCode: string | null;
  /** partner_id.phone; null or '' when unset (Odoo False). */
  readonly partnerPhone: string | null;
  /** company_id.has_received_warning_stock_sms. */
  readonly companyHasReceivedWarning: boolean;
}

/**
 * `_check_warn_sms` (stock_picking.py:18-29): a delivery warns when its
 * company confirms by SMS, it is outgoing, its partner has a phone, no test is
 * running and the company has not received the warning yet. The second
 * `_get_text_validation('sms')` check (:27) repeats the first (:21), so it adds
 * no condition. The result keeps the input order, like the recordset union.
 */
export function selectWarnSmsPickings(
  pickings: readonly WarnSmsPicking[],
  currentTest: boolean,
): bigint[] {
  return pickings
    .filter(
      (picking) =>
        picking.companyTextValidation &&
        picking.pickingTypeCode === 'outgoing' &&
        Boolean(picking.partnerPhone) &&
        !currentTest &&
        !picking.companyHasReceivedWarning,
    )
    .map((picking) => picking.id);
}

export interface PreActionDoneHookOptions {
  /** Whether super()._pre_action_done_hook() returned True (`res is True`). */
  readonly superIsTrue: boolean;
  /** env.context.get('skip_sms'). */
  readonly skipSms: boolean;
}

export interface PreActionDoneHookPlan {
  /** Whether the confirm wizard opens instead of validating directly. */
  readonly openWarnWizard: boolean;
  /** The pickings the wizard is created with (`pick_ids`); empty when closed. */
  readonly pickingIds: readonly bigint[];
}

/**
 * `_pre_action_done_hook` (stock_picking.py:10-16): only a True super result
 * is followed by the SMS warning, and `skip_sms` disables it. Building the
 * wizard action (`_action_generate_warn_sms_wizard`, :31-44) is the caller's.
 */
export function planPreActionDoneHook(
  warnPickingIds: readonly bigint[],
  options: PreActionDoneHookOptions,
): PreActionDoneHookPlan {
  const openWarnWizard = options.superIsTrue && !options.skipSms && warnPickingIds.length > 0;
  return {
    openWarnWizard,
    pickingIds: openWarnWizard ? [...warnPickingIds] : [],
  };
}

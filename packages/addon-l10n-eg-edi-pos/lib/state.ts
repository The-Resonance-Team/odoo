/**
 * `pos.order.l10n_eg_edi_pos_state` (l10n_eg_edi_pos/models/pos_order.py:16-29)
 * and the states the addon writes. The same seven values are the selection and
 * the labels the Point of Sale ticket screen shows
 * (static/src/overrides/screens/ticket_screen.js:9-28).
 */
export const POS_ETA_STATES = [
  { value: 'to_send', label: 'To Send' },
  { value: 'sent', label: 'Sent' },
  { value: 'sent_test', label: 'Sent (Test)' },
  { value: 'error', label: 'Error' },
  { value: 'error_test', label: 'Error (Test)' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'rejected_test', label: 'Rejected (Test)' },
] as const;

export type PosEtaState = (typeof POS_ETA_STATES)[number]['value'];

const TEST_STATES = {
  sent: 'sent_test',
  error: 'error_test',
  rejected: 'rejected_test',
} as const;

/**
 * `pos.order._l10n_eg_edi_pos_state_for` (models/pos_order.py:58-61): in
 * pre-production the terminal states get a `_test` suffix; `to_send` never
 * does.
 */
export function stateForPreprod(state: PosEtaState, preprod: boolean): PosEtaState {
  if (preprod && state in TEST_STATES) {
    return TEST_STATES[state as keyof typeof TEST_STATES];
  }
  return state;
}

/**
 * `TicketScreen.etaStatus` (static/src/overrides/screens/ticket_screen.js:9-28):
 * the translated label for a state, or the empty string for anything else
 * (including an unset state).
 */
export function etaStatusLabel(state: string | null | undefined): string {
  return POS_ETA_STATES.find((entry) => entry.value === state)?.label ?? '';
}

export interface PosOrderPaidInput {
  /** `self.country_code` of the POS order's company/fiscal context. */
  readonly countryCode: string | null | undefined;
  /** `self.config_id.l10n_eg_edi_pos_enable`. */
  readonly etaEnabled: boolean;
  /** `self.refunded_order_id` is set. */
  readonly isRefund: boolean;
  /** `self.partner_id.is_company` (false when there is no partner). */
  readonly partnerIsCompany: boolean;
  /** `self.l10n_eg_edi_pos_state`. */
  readonly state: PosEtaState | null | undefined;
}

export interface PosOrderPaidPlan {
  /** Odoo raises `UserError("You're not allowed to issue sales receipts to business buyers.")` before `super()`. */
  readonly blockBusinessBuyer: boolean;
  /** After `super()`, `_l10n_eg_edi_pos_send` runs. */
  readonly send: boolean;
}

/**
 * `pos.order.action_pos_order_paid` (models/pos_order.py:40-56): an EG POS
 * order with ETA enabled blocks a new sale to a company partner, then sends
 * unless it is already `sent`/`sent_test`. A blocked order never reaches the
 * send branch because Odoo raised first.
 */
export function planPosOrderPaid(input: PosOrderPaidInput): PosOrderPaidPlan {
  const egEnabled = input.countryCode === 'EG' && input.etaEnabled;
  const blockBusinessBuyer = egEnabled && !input.isRefund && input.partnerIsCompany;
  const send =
    !blockBusinessBuyer && egEnabled && input.state !== 'sent' && input.state !== 'sent_test';
  return { blockBusinessBuyer, send };
}

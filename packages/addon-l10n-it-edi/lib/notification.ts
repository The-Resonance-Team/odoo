// SdI notification state machine.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   WAITING_STATES                     :27
//   SDI_RESETTABLE_STATES              :28
//   _compute_show_reset_to_draft_button :268-273
//   _check_draftable                   :275-281
//   action_check_l10n_it_edi           :441-453
//   _l10n_it_edi_check_send_state       :1271-1290
//   _l10n_it_edi_parse_notification     :2544-2566
//   _l10n_it_edi_transform_notification :2568-2606
//   _l10n_it_edi_write_send_state       :2608-2627

/** States in which the SdI is still working on the file (:27). */
export const WAITING_STATES: readonly string[] = ['being_sent', 'processing', 'forward_attempt'];

/** States from which the move may go back to draft (:28); false is the unset state. */
export const SDI_RESETTABLE_STATES: readonly (string | false)[] = [
  false,
  'rejected',
  'rejected_by_pa_partner',
];

export type ItSdiState =
  | 'being_sent'
  | 'processing'
  | 'forward_attempt'
  | 'forwarded'
  | 'accepted_by_pa_partner'
  | 'forward_failed'
  | 'accepted_by_pa_partner_after_expiry'
  | 'rejected'
  | 'rejected_by_pa_partner'
  | false;

/** Whether the reset-to-draft button may show (:268-281). */
export function canResetToDraft(state: ItSdiState): boolean {
  return SDI_RESETTABLE_STATES.includes(state);
}

/** The UserError message of _check_draftable (:275-281), or null when allowed. */
export function checkDraftableMessage(states: readonly ItSdiState[]): string | null {
  if (states.some((state) => !SDI_RESETTABLE_STATES.includes(state))) {
    return (
      'You cannot reset to draft invoices that were sent to the SdI. ' +
      'If you need to modify them, you must issue a credit or debit note.'
    );
  }
  return null;
}

/**
 * The decision of action_check_l10n_it_edi (:441-453): an error when the
 * move is not waiting for the SdI, a plain reload while it is being sent,
 * otherwise the state update.
 */
export function checkSendAction(input: {
  readonly transaction: string | false | null;
  readonly state: ItSdiState;
  readonly partnerIsPublicAdministration: boolean;
}): 'error' | 'reload' | 'update' {
  const waiting = Boolean(input.transaction) || WAITING_STATES.includes(input.state as string);
  const forwardedToNonPa = input.state === 'forwarded' && !input.partnerIsPublicAdministration;
  if (!waiting || forwardedToNonPa) return 'error';
  if (input.state === 'being_sent') return 'reload';
  return 'update';
}

/**
 * The search condition of _l10n_it_edi_check_send_state (:1271-1290):
 * a pending transaction whose state still waits, or a forwarded file to a
 * partner whose 6-character PA index is set.
 */
export function moveIsWaitingForSdiUpdate(move: {
  readonly transaction: string | false | null;
  readonly state: ItSdiState;
  readonly partnerPaIndex: string | false | null;
}): boolean {
  if (!move.transaction) return false;
  if (WAITING_STATES.includes(move.state as string)) return true;
  return move.state === 'forwarded' && /^.{6}$/.test(move.partnerPaIndex || '');
}

/** The values _l10n_it_edi_parse_notification (:2544-2566) extracts from the notification XML. */
export interface ItParsedNotification {
  readonly sdiState: string;
  readonly errors?: readonly (readonly [string, string])[];
  readonly outcome?: string;
  readonly outcomeDescription?: string;
  readonly date?: Date;
  readonly filename?: string;
}

/** get_datetime (account_move.py:51-59): an ISO 8601 FatturaPA datetime, or false. */
export function parseFatturaPaDatetime(text: string | null | undefined): Date | false {
  if (!text) return false;
  const match =
    /^([-+]?\d{4,})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(
      text.trim(),
    );
  if (!match) return false;
  const [, year, month, day, hour, minute, second, fraction, offset] = match;
  const ms = fraction ? Number(`0.${fraction}`) * 1000 : 0;
  let date = new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour ?? 0),
      Number(minute ?? 0),
      Number(second ?? 0),
      Math.round(ms),
    ),
  );
  if (Number.isNaN(date.getTime())) return false;
  if (offset && offset !== 'Z') {
    const sign = offset.startsWith('-') ? -1 : 1;
    const digits = offset.slice(1).replace(':', '');
    const offsetMinutes = sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2)));
    date = new Date(date.getTime() - offsetMinutes * 60000);
  }
  return date;
}

/** get_date (account_move.py:46-49): the date part only. */
export function parseFatturaPaDate(text: string | null | undefined): Date | false {
  const datetime = parseFatturaPaDatetime(text);
  if (!datetime) return false;
  return new Date(
    Date.UTC(datetime.getUTCFullYear(), datetime.getUTCMonth(), datetime.getUTCDate()),
  );
}

/** The notification after _l10n_it_edi_transform_notification (:2568-2606). */
export interface ItTransformedNotification extends ItParsedNotification {
  readonly state: ItSdiState;
  readonly transaction: string | false;
  readonly sendAckToEdiProxy: boolean;
  readonly filename: string;
  readonly date: Date;
  readonly errors: readonly (readonly [string, string])[];
}

/** The state map of _l10n_it_edi_transform_notification (:2577-2588), as key → state. */
const STATE_MAP: Readonly<Record<string, ItSdiState>> = {
  not_found: false,
  awaiting_outcome: 'processing',
  notificaScarto: 'rejected',
  ricevutaConsegna: 'forwarded',
  forward_attempt: 'forward_attempt',
  notificaMancataConsegna: 'forward_failed',
  'notificaEsito:EC01': 'accepted_by_pa_partner',
  'notificaEsito:EC02': 'rejected_by_pa_partner',
  notificaDecorrenzaTermini: 'accepted_by_pa_partner_after_expiry',
};

/**
 * _l10n_it_edi_transform_notification (:2568-2606): the SdI state and the
 * outcome select the new state; without an outcome only the plain state key
 * is looked up. An unknown combination resets the state. The transaction is
 * kept unless the state is unset or rejected, and the proxy is acked only
 * for a known state. The filename falls back to the attachment name, the
 * date to the caller's today.
 */
export function transformNotification(input: {
  readonly notification: ItParsedNotification;
  readonly currentTransaction: string | false;
  readonly attachmentName?: string | false;
  readonly today: Date;
}): ItTransformedNotification {
  const { notification } = input;
  const filename = notification.filename || input.attachmentName || '';
  const outcome = notification.outcome || false;
  const key = outcome ? `${notification.sdiState}:${outcome}` : notification.sdiState;
  const state = STATE_MAP[key] ?? false;
  return {
    ...notification,
    state,
    transaction: state === false || state === 'rejected' ? false : input.currentTransaction,
    sendAckToEdiProxy: Boolean(state),
    filename,
    date: notification.date || input.today,
    errors: notification.errors || [],
  };
}

/** The write plan of _l10n_it_edi_write_send_state (:2608-2627). */
export function writeSendStatePlan(
  notification: ItTransformedNotification,
  oldState: ItSdiState,
): {
  readonly state: ItSdiState;
  readonly transaction: string | false;
  readonly postMessage: boolean;
  readonly clearAttachment: boolean;
} {
  return {
    state: notification.state,
    transaction: notification.transaction,
    postMessage: oldState !== notification.state,
    clearAttachment: notification.state === 'rejected',
  };
}

/**
 * _inverse_l10n_it_edi_state (account_move.py:370-373): a rejected move is no
 * longer marked as sent.
 */
export function isMoveSentAfterStateInverse(isMoveSent: boolean, state: ItSdiState): boolean {
  if (isMoveSent && (state === 'rejected' || state === 'rejected_by_pa_partner')) return false;
  return isMoveSent;
}

/** The notification the demo mode fabricates (:2490-2504). */
export function demoNotification(
  filename: string,
  today: Date,
  uuid: string,
): ItTransformedNotification {
  return {
    sdiState: '',
    state: 'forwarded',
    transaction: `demo_${uuid}`,
    sendAckToEdiProxy: false,
    filename,
    date: today,
    errors: [],
  };
}

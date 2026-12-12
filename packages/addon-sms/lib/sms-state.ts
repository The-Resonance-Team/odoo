// Pure ports of the Odoo 20 sms.sms state vocabulary and tracker planning.
// Source: odoo-old/addons/sms/models/sms_sms.py (pinned 67611077d3ee):
//   IAP_TO_SMS_STATE_SUCCESS           :23-31
//   BOUNCE_DELIVERY_ERRORS             :33-35
//   DELIVERY_ERRORS                   :37-39
//   _compute_sms_tracker_id           :90-96
//   action_set_canceled/error/outgoing :98-105
//   _update_sms_state_and_trackers    :232-236
// Recordsets, searches, writes and the sms.tracker notification update stay in
// the caller.

/** sms.sms.state selection (:47-54). */
export type SmsState = 'outgoing' | 'process' | 'pending' | 'sent' | 'error' | 'canceled';

/**
 * IAP_TO_SMS_STATE_SUCCESS (:23-31): the IAP result states that count as a
 * success, mapped to the sms state to store. 'sent' and 'delivered' are not
 * returned by the send call; they arrive through webhook events.
 */
export const IAP_TO_SMS_STATE_SUCCESS: Readonly<Record<string, SmsState>> = Object.freeze({
  processing: 'process',
  success: 'pending',
  sent: 'pending',
  delivered: 'sent',
});

/** BOUNCE_DELIVERY_ERRORS (:33-35). */
export const BOUNCE_DELIVERY_ERRORS: ReadonlySet<string> = new Set([
  'sms_invalid_destination',
  'sms_not_allowed',
  'sms_rejected',
]);

/** DELIVERY_ERRORS (:37-39): the delivery errors plus the bounce ones. */
export const DELIVERY_ERRORS: ReadonlySet<string> = new Set([
  'sms_expired',
  'sms_not_delivered',
  ...BOUNCE_DELIVERY_ERRORS,
]);

export interface SmsTrackerCandidate {
  readonly id: bigint;
  /** sms.sms.uuid; null when the record has none yet. */
  readonly uuid?: string | null;
}

export interface SmsTrackerRecord {
  readonly id: bigint;
  /** sms.tracker.sms_uuid. */
  readonly smsUuid: string;
}

/**
 * _compute_sms_tracker_id (:90-96): every sms starts without a tracker; the
 * tracker whose sms_uuid matches gets assigned. The tracker search is the
 * caller's input. A duplicated tracker uuid keeps the last one, as the source's
 * dict comprehension does.
 */
export function computeSmsTrackerIds(
  smsRecords: readonly SmsTrackerCandidate[],
  trackers: readonly SmsTrackerRecord[],
): Map<bigint, bigint | null> {
  const trackerIdByUuid = new Map<string, bigint>();
  for (const tracker of trackers) {
    trackerIdByUuid.set(tracker.smsUuid, tracker.id);
  }
  const result = new Map<bigint, bigint | null>();
  for (const sms of smsRecords) {
    const trackerId = sms.uuid ? trackerIdByUuid.get(sms.uuid) : undefined;
    result.set(sms.id, trackerId ?? null);
  }
  return result;
}

export interface SmsStateUpdatePlan {
  /** Values for the sms.sms write (:234). */
  readonly write: { readonly state: SmsState; readonly failureType: string | null };
  /** Arguments of sms.tracker._action_update_from_sms_state (:236). */
  readonly tracker: { readonly smsState: SmsState; readonly failureType: string | null };
}

/**
 * action_set_canceled/error/outgoing (:98-105) through
 * _update_sms_state_and_trackers (:232-236): the sms write values, then the
 * same state update for its trackers. Odoo's False/None failure type is null.
 * The tracker's notification status mapping (sms_tracker.py:23-31) is not
 * ported.
 */
export function planSmsStateUpdate(
  newState: SmsState,
  failureType: string | null = null,
): SmsStateUpdatePlan {
  return {
    write: { state: newState, failureType },
    tracker: { smsState: newState, failureType },
  };
}

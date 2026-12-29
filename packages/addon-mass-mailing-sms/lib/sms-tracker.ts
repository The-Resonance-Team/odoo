// Pure ports of Odoo 20 mass_mailing_sms sms.tracker decisions.
// Source: addons/mass_mailing_sms/models/sms_tracker.py

export type SmsTraceStatus =
  | 'outgoing'
  | 'process'
  | 'pending'
  | 'sent'
  | 'cancel'
  | 'bounce'
  | 'error'
  | 'open'
  | 'reply';

export type SmsProviderState = 'error' | 'process' | 'outgoing' | 'canceled' | 'pending' | 'sent';

/** `SMS_STATE_TO_TRACE_STATUS` (sms_tracker.py:8-17). */
export const SMS_STATE_TO_TRACE_STATUS: Readonly<Record<SmsProviderState, SmsTraceStatus>> = {
  error: 'error',
  process: 'process',
  outgoing: 'outgoing',
  canceled: 'cancel',
  pending: 'pending',
  sent: 'sent',
};

export function traceStatusFromSmsState(state: SmsProviderState): SmsTraceStatus {
  return SMS_STATE_TO_TRACE_STATUS[state];
}

/**
 * The statuses that prevent an update, by target trace status
 * (sms_tracker.py:39-48).
 */
export const TRACE_STATUSES_TO_IGNORE: Readonly<Record<SmsTraceStatus, readonly SmsTraceStatus[]>> =
  {
    cancel: ['cancel', 'process', 'pending', 'sent'],
    outgoing: ['outgoing', 'process', 'pending', 'sent'],
    process: ['process', 'pending', 'sent'],
    pending: ['pending', 'sent'],
    bounce: ['bounce'],
    sent: ['sent'],
    error: ['error'],
    open: [],
    reply: [],
  };

export interface TraceStatusUpdate {
  readonly traceStatus: SmsTraceStatus;
  readonly failureType: string | false;
  readonly failureReason: string | false;
}

export interface TraceUpdatePlan {
  /** Trace ids that should be updated (others are ignored by status). */
  readonly toUpdateIds: bigint[];
  /** Values to write when updating. */
  readonly values: TraceStatusUpdate;
  /** Trace ids whose sent_datetime should be set now. */
  readonly sentDatetimeIds: bigint[];
  /** 'bounce' and 'error' use dedicated trace methods instead of a plain write. */
  readonly action: 'write' | 'set_bounced' | 'set_failed';
}

export interface SmsTraceLike {
  readonly id: bigint;
  readonly traceStatus: SmsTraceStatus;
  readonly sentDatetime: string | null;
}

/**
 * `_update_sms_traces` (sms_tracker.py:31-68): selects traces to update and
 * decides the write/action and which traces get a sent_datetime. The actual ORM
 * writes are the caller's responsibility.
 */
export function planSmsTraceUpdate(
  traces: readonly SmsTraceLike[],
  traceStatus: SmsTraceStatus,
  failureType: string | false = false,
  failureReason: string | false = false,
): TraceUpdatePlan | null {
  if (traces.length === 0) {
    return null;
  }
  const ignored = new Set(TRACE_STATUSES_TO_IGNORE[traceStatus] ?? []);
  const toUpdate = traces.filter((t) => !ignored.has(t.traceStatus));
  if (toUpdate.length === 0) {
    return null;
  }
  const action =
    traceStatus === 'bounce' ? 'set_bounced' : traceStatus === 'error' ? 'set_failed' : 'write';
  const sentDatetimeIds = toUpdate
    .filter(
      (t) =>
        !['outgoing', 'process', 'error', 'cancel'].includes(traceStatus) && t.sentDatetime == null,
    )
    .map((t) => t.id);
  return {
    toUpdateIds: toUpdate.map((t) => t.id),
    values: { traceStatus, failureType, failureReason },
    sentDatetimeIds,
    action,
  };
}

export interface MailingLike {
  readonly id: bigint;
  readonly state: string;
  readonly sentDate: string | null;
  readonly hasProcessTrace: boolean;
}

export interface MailingDoneWrite {
  readonly id: bigint;
  readonly values: {
    readonly state: 'done';
    readonly kpiMailRequired: boolean;
  };
}

/**
 * `_update_sms_mailings` (sms_tracker.py:70-95): mark mailings done when no
 * trace is still in process. The caller supplies the "has process trace" fact.
 * `sent_date` is set to now by the caller; this plan only reports whether
 * `kpi_mail_required` must be set (when sent_date was empty before).
 */
export function planMailingsMarkedDone(mailings: readonly MailingLike[]): MailingDoneWrite[] {
  const result: MailingDoneWrite[] = [];
  for (const mailing of mailings) {
    if (mailing.hasProcessTrace || mailing.state === 'done') {
      continue;
    }
    result.push({
      id: mailing.id,
      values: { state: 'done', kpiMailRequired: mailing.sentDate == null },
    });
  }
  return result;
}

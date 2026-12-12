// Pure ports of the Odoo 20 sms.sms queue and resend decisions.
// Source: odoo-old/addons/sms/models/sms_sms.py (pinned 67611077d3ee):
//   resend_failed        :129-154
//   _process_queue       :156-167
//   _get_send_batch_size :169-170
//   _get_sms_company     :172-173
//   _split_batch         :175-177
// with odoo/tools/misc.py:630-643 for split_every. The searches, record
// locks, sends and cron progress commit stay in the caller.

import type { SmsState } from './sms-state';

/**
 * _get_send_batch_size (:169-170): the sms.session.batch.size config value,
 * 500 when it is falsy. get_int returns 0 for an unset parameter, so only
 * falsy values fall back; a negative value is kept as Odoo keeps it.
 */
export function getSendBatchSize(configValue: number | null | undefined): number {
  return configValue || 500;
}

/**
 * _split_batch (:175-177) with split_every (misc.py:630-643): consecutive
 * slices of at most batchSize, in order. A zero batch size yields no batch at
 * all, as islice(iterator, 0) does; a negative one raises where islice raises.
 */
export function splitSmsBatch<T>(items: readonly T[], batchSize: number): T[][] {
  if (batchSize < 0) {
    throw new RangeError('batch size must be zero or positive');
  }
  const batches: T[][] = [];
  if (batchSize === 0) {
    return batches;
  }
  for (let index = 0; index < items.length; index += batchSize) {
    batches.push(items.slice(index, index + batchSize));
  }
  return batches;
}

export interface SmsQueueProgress {
  /** len(records) handed to ir.cron._commit_progress. */
  readonly processed: number;
  /** Remaining search count, only meaningful for a full batch. */
  readonly remaining: number;
}

/**
 * _process_queue tail (:167): nothing to commit without records; the remaining
 * count is reported only when the batch was full, 0 otherwise.
 */
export function planSmsQueueProgress(
  recordsCount: number,
  batchSize: number,
  remainingCount: number,
): SmsQueueProgress | null {
  if (recordsCount === 0) {
    return null;
  }
  return { processed: recordsCount, remaining: recordsCount === batchSize ? remainingCount : 0 };
}

/**
 * _get_sms_company (:172-173): the mail message's record company, otherwise
 * the current company.
 */
export function resolveSmsCompany(
  messageCompanyId: bigint | null | undefined,
  currentCompanyId: bigint,
): bigint {
  return messageCompanyId || currentCompanyId;
}

export interface SmsResendRecord {
  readonly id: bigint;
  readonly state: SmsState;
  readonly toDelete: boolean;
}

export type SmsNotificationType = 'success' | 'danger';

/** The ir.actions.client display_notification dict returned by resend_failed. */
export interface SmsNotificationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly title: string;
    readonly message: string;
    readonly type: SmsNotificationType;
  };
}

export interface SmsResendPlan {
  /** Error records not marked for deletion: they are set to outgoing and sent. */
  readonly resendIds: readonly bigint[];
  readonly notification: SmsNotificationAction;
}

/**
 * resend_failed (:129-154): error records not marked for deletion are resent;
 * the notification is a success when some records no longer exist after the
 * send (existsCount), a warning when none was resent, and a danger when the
 * selected records could not be resent. The total in the success message is
 * every selected record, not only the resent ones. The state write and the
 * send itself stay in the caller; existsCount is ignored when nothing is
 * resent.
 */
export function planResendFailed(
  records: readonly SmsResendRecord[],
  existsCount: number,
): SmsResendPlan {
  const resendIds = records
    .filter((record) => record.state === 'error' && !record.toDelete)
    .map((record) => record.id);
  let title = 'Warning';
  let type: SmsNotificationType = 'danger';
  let message: string;
  if (resendIds.length > 0) {
    const successCount = resendIds.length - existsCount;
    if (successCount > 0) {
      title = 'Success';
      type = 'success';
      message = `${successCount} out of the ${records.length} selected SMS Text Messages have successfully been resent.`;
    } else {
      message = 'The SMS Text Messages could not be resent.';
    }
  } else {
    message = 'There are no SMS Text Messages to resend.';
  }
  return {
    resendIds,
    notification: {
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: { title, message, type },
    },
  };
}

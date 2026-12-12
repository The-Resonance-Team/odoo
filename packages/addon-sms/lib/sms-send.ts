// Pure ports of the Odoo 20 sms.sms sending decisions.
// Source: odoo-old/addons/sms/models/sms_sms.py (pinned 67611077d3ee):
//   _send_with_api message grouping  :195-199
//   _send_with_api error fallback   :202-210
//   _send_with_api result handling  :212-230
//   _handle_call_result_hook        :238-246
// and odoo-old/addons/sms/tools/sms_api.py:37-41, :56-65 for the failure type
// map the caller passes in. The IAP call, searches, writes and bus delivery
// stay in the caller.

import { type NoCreditNotificationParams, buildNoCreditNotification } from '@odoo/addon-iap-mail';

import { IAP_TO_SMS_STATE_SUCCESS, type SmsState } from './sms-state';

/** A record identified by its sms uuid, the key IAP results come back with. */
export interface SmsUuidRecord {
  readonly id: bigint;
  readonly uuid: string;
}

export interface SmsMessageRecord extends SmsUuidRecord {
  readonly body: string | null;
  readonly number: string | null;
  readonly smsType?: string | null;
}

export interface SmsIapNumber {
  readonly number: string | null;
  readonly uuid: string;
}

/** One element of the messages sent to _send_sms_batch (:195-199). */
export interface SmsIapMessage {
  readonly content: string | null;
  readonly numbers: readonly SmsIapNumber[];
  readonly smsType: 'marketing' | 'alert';
}

/**
 * _send_with_api message grouping (:195-199): records are grouped by body,
 * keeping the first-seen body order and the record order inside a group; a
 * group is marketing when any of its records is marketing, alert otherwise.
 */
export function buildSmsMessages(records: readonly SmsMessageRecord[]): SmsIapMessage[] {
  const byBody = new Map<string | null, SmsMessageRecord[]>();
  for (const record of records) {
    const group = byBody.get(record.body) ?? [];
    group.push(record);
    byBody.set(record.body, group);
  }
  return [...byBody].map(([body, group]) => ({
    content: body,
    numbers: group.map((record) => ({ number: record.number, uuid: record.uuid })),
    smsType: group.some((record) => record.smsType === 'marketing') ? 'marketing' : 'alert',
  }));
}

/** One element of the provider's send response, as consumed by :212-230. */
export interface SmsProviderResult {
  readonly uuid: string;
  readonly state: string;
  readonly failureReason?: string | null;
}

export type SmsSendFailurePlan =
  | { readonly raise: true }
  | { readonly raise: false; readonly results: readonly SmsProviderResult[] };

/**
 * _send_with_api exception branch (:202-210): the IAP error is re-raised when
 * asked, otherwise every record gets a server_error result.
 */
export function planSmsSendFailure(
  records: readonly SmsUuidRecord[],
  raiseException = false,
): SmsSendFailurePlan {
  if (raiseException) {
    return { raise: true };
  }
  return {
    raise: false,
    results: records.map((record) => ({ uuid: record.uuid, state: 'server_error' })),
  };
}

/** What the source asks sms.tracker to do before writing the sms state. */
export type SmsTrackerUpdate =
  | {
      readonly kind: 'sms-state';
      readonly smsState: SmsState;
      readonly failureType: string | null;
      readonly failureReason: string | null;
    }
  | {
      readonly kind: 'provider-error';
      readonly providerError: string;
      readonly failureReason: string | null;
    };

/** One sms write planned from the provider results. */
export interface SmsSendResultUpdate {
  readonly smsId: bigint;
  readonly state: SmsState;
  readonly failureType: string | null;
  readonly toDelete: boolean;
  readonly tracker: SmsTrackerUpdate;
}

export interface SmsSendResultsOptions {
  /** SmsApi.PROVIDER_TO_SMS_FAILURE_TYPE (sms_api.py:37-41, :56-65). */
  readonly providerToFailureType?: Readonly<Record<string, string>>;
  /** send(unlink_sent); true by default. */
  readonly unlinkSent?: boolean;
  /** IAP_TO_SMS_STATE_SUCCESS, overridable for tests. */
  readonly iapToSmsStateSuccess?: Readonly<Record<string, SmsState>>;
}

/**
 * _send_with_api result handling (:212-230): results are grouped by
 * (state, failure_reason) like odoo.tools.groupby, each group applies to the
 * records sharing its uuids, a successful IAP state maps through
 * IAP_TO_SMS_STATE_SUCCESS (tracker update first, then the state write), and a
 * failure maps through PROVIDER_TO_SMS_FAILURE_TYPE with 'unknown' as the
 * fallback; a known failure updates the tracker from the error state, an
 * unknown one from the provider error. Every write carries to_delete when
 * unlink_sent is set, errors included. Updates are returned in group order, so
 * a uuid repeated in several groups produces several updates applied in order.
 * The source iterates the searched recordset; the port keeps the caller order.
 */
export function planSmsSendResults(
  records: readonly SmsUuidRecord[],
  results: readonly SmsProviderResult[],
  options: SmsSendResultsOptions = {},
): SmsSendResultUpdate[] {
  const successByIapState = options.iapToSmsStateSuccess ?? IAP_TO_SMS_STATE_SUCCESS;
  const providerToFailureType = options.providerToFailureType ?? {};
  const toDelete = options.unlinkSent ?? true;

  interface ResultGroup {
    readonly state: string;
    readonly failureReason: string | null;
    readonly uuids: string[];
  }
  const groups = new Map<string, ResultGroup>();
  for (const result of results) {
    const failureReason = result.failureReason ?? null;
    const key = JSON.stringify([result.state, failureReason]);
    const group = groups.get(key);
    if (group) {
      group.uuids.push(result.uuid);
    } else {
      groups.set(key, { state: result.state, failureReason, uuids: [result.uuid] });
    }
  }

  const updates: SmsSendResultUpdate[] = [];
  for (const group of groups.values()) {
    const uuids = new Set(group.uuids);
    const successState = successByIapState[group.state];
    const failureType = providerToFailureType[group.state] ?? 'unknown';
    for (const sms of records) {
      if (!uuids.has(sms.uuid)) {
        continue;
      }
      if (successState) {
        updates.push({
          smsId: sms.id,
          state: successState,
          failureType: null,
          toDelete,
          tracker: {
            kind: 'sms-state',
            smsState: successState,
            failureType: null,
            failureReason: null,
          },
        });
        continue;
      }
      updates.push({
        smsId: sms.id,
        state: 'error',
        failureType,
        toDelete,
        tracker:
          failureType !== 'unknown'
            ? {
                kind: 'sms-state',
                smsState: 'error',
                failureType,
                failureReason: group.failureReason,
              }
            : {
                kind: 'provider-error',
                providerError: group.state,
                failureReason: group.failureReason,
              },
      });
    }
  }
  return updates;
}

/**
 * _handle_call_result_hook (:238-246): every insufficient_credit result sends a
 * no-credit notification for the sms service, titled "Not enough credits to
 * send SMS". The English source title is kept; the caller translates. The bus
 * delivery and the get_credits_url lookup stay in the caller, and the params
 * come from addon-iap-mail's builder.
 */
export function collectNoCreditNotifications(
  results: readonly SmsProviderResult[],
  getCreditsUrl: string,
): NoCreditNotificationParams[] {
  return results
    .filter((result) => result.state === 'insufficient_credit')
    .map(() => buildNoCreditNotification('Not enough credits to send SMS', getCreditsUrl));
}

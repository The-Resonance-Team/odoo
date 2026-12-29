// Pure ports of the sms_twilio sms.sms extensions.
// Source: odoo-old/addons/sms_twilio/models/sms_sms.py (pinned 67611077d3ee):
//   create                  :24-28
//   _split_by_api           :33-48
//   _get_sms_company        :50-51
//   _get_send_batch_size    :53-57
//   _handle_call_result_hook :59-76
// Searches, writes, the API construction and the IAP/no-credit delivery stay in the caller.

import { getSendBatchSize } from '@odoo/addon-sms';

import type { SmsProvider } from './res-company';

/** A company and the SMS provider it selected. */
export interface CompanySmsProvider {
  readonly id: bigint;
  readonly smsProvider: SmsProvider;
}

/** `create` (sms_sms.py:24-28): the default record_company_id. */
export function resolveRecordCompanyId(
  recordCompanyId: bigint | null | undefined,
  currentCompanyId: bigint,
): bigint {
  return recordCompanyId || currentCompanyId;
}

/** One sms.sms record reduced to what the API split reads. */
export interface SmsCompanyRef {
  readonly smsId: bigint;
  readonly companyId: bigint;
}

/** One Twilio API batch: the company and its SMS in record order. */
export interface TwilioSmsBatch {
  readonly companyId: bigint;
  readonly smsIds: readonly bigint[];
}

export interface SmsSplitByApi {
  /** Batches for Twilio companies, in first-seen company order. */
  readonly twilioBatches: readonly TwilioSmsBatch[];
  /** SMS of every other company, sent through the base API in one batch. */
  readonly iapSmsIds: readonly bigint[];
}

/**
 * `_split_by_api` (sms_sms.py:33-48): group the SMS by company, Twilio
 * companies get their own Twilio batch, the others are collected for super().
 * A company missing from `companies` falls back to the base provider.
 */
export function planSmsSplitByApi(
  smsRecords: readonly SmsCompanyRef[],
  companies: readonly CompanySmsProvider[],
): SmsSplitByApi {
  const providerById = new Map(companies.map((company) => [company.id, company.smsProvider]));
  const byCompany = new Map<bigint, bigint[]>();
  for (const sms of smsRecords) {
    const group = byCompany.get(sms.companyId) ?? [];
    group.push(sms.smsId);
    byCompany.set(sms.companyId, group);
  }
  const twilioBatches: TwilioSmsBatch[] = [];
  const iapSmsIds: bigint[] = [];
  for (const [companyId, smsIds] of byCompany) {
    if ((providerById.get(companyId) ?? 'iap') === 'twilio') {
      twilioBatches.push({ companyId, smsIds });
    } else {
      iapSmsIds.push(...smsIds);
    }
  }
  return { twilioBatches, iapSmsIds };
}

export interface SmsCompanyResolutionInput {
  /** sms.mail_message_id.record_company_id. */
  readonly messageRecordCompanyId?: bigint | null;
  /** sms.record_company_id. */
  readonly recordCompanyId?: bigint | null;
  /** The current company, the base `_get_sms_company` fallback. */
  readonly currentCompanyId: bigint;
}

/** `_get_sms_company` (sms_sms.py:50-51): message company, record company, current. */
export function resolveSmsCompanyId(input: SmsCompanyResolutionInput): bigint {
  return input.messageRecordCompanyId || input.recordCompanyId || input.currentCompanyId;
}

/**
 * `_get_send_batch_size` (sms_sms.py:53-57): when any involved company sends
 * through Twilio, 'sms_twilio.session.batch.size' or 10; otherwise the base
 * 'sms.session.batch.size' or 500 (addon-sms).
 */
export function getSmsSendBatchSize(
  companyProviders: readonly SmsProvider[],
  twilioConfigValue: number | null | undefined,
  smsConfigValue: number | null | undefined = null,
): number {
  if (companyProviders.length > 0 && companyProviders.includes('twilio')) {
    return twilioConfigValue || 10;
  }
  return getSendBatchSize(smsConfigValue);
}

/** One Twilio-managed sms.sms record for the call result hook. */
export interface TwilioSmsRecord {
  readonly id: bigint;
  readonly uuid: string | null;
  readonly companyId: bigint;
  readonly trackerId: bigint | null;
}

/** The provider result fields `_handle_call_result_hook` reads. */
export interface SmsCallResult {
  readonly uuid: string;
  readonly smsTwilioSid?: string | null;
}

export interface TrackerSidUpdate {
  readonly trackerId: bigint;
  readonly smsTwilioSid: string;
}

export interface SmsCallResultHookPlan {
  /** The Twilio sid writes on sms.tracker, one per tracker, in first-seen order. */
  readonly trackerUpdates: readonly TrackerSidUpdate[];
  /** The SMS handed to super()._handle_call_result_hook, in record order. */
  readonly iapSmsIds: readonly bigint[];
}

/**
 * `_handle_call_result_hook` (sms_sms.py:59-76): Twilio SMS are grouped by
 * uuid and each result stores its Twilio sid on the matching trackers; the
 * other SMS go to the base hook. The grouped write targets the tracker
 * recordset, so a tracker reached twice keeps one entry with the last sid.
 */
export function planSmsCallResultHook(
  smsRecords: readonly TwilioSmsRecord[],
  companies: readonly CompanySmsProvider[],
  results: readonly SmsCallResult[],
): SmsCallResultHookPlan {
  const providerById = new Map(companies.map((company) => [company.id, company.smsProvider]));
  const twilioSms: TwilioSmsRecord[] = [];
  const iapSmsIds: bigint[] = [];
  for (const sms of smsRecords) {
    if ((providerById.get(sms.companyId) ?? 'iap') === 'twilio') {
      twilioSms.push(sms);
    } else {
      iapSmsIds.push(sms.id);
    }
  }
  const smsByUuid = new Map<string, TwilioSmsRecord[]>();
  for (const sms of twilioSms) {
    if (sms.uuid === null) {
      continue;
    }
    const group = smsByUuid.get(sms.uuid) ?? [];
    group.push(sms);
    smsByUuid.set(sms.uuid, group);
  }
  const trackerUpdates = new Map<bigint, string>();
  for (const result of results) {
    const group = smsByUuid.get(result.uuid);
    if (!group || !result.smsTwilioSid) {
      continue;
    }
    for (const sms of group) {
      if (sms.trackerId !== null) {
        trackerUpdates.set(sms.trackerId, result.smsTwilioSid);
      }
    }
  }
  return {
    trackerUpdates: [...trackerUpdates].map(([trackerId, smsTwilioSid]) => ({
      trackerId,
      smsTwilioSid,
    })),
    iapSmsIds,
  };
}

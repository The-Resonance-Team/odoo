// Pure ports of Odoo 20 mass_mailing_sms sms.composer decisions.
// Source: addons/mass_mailing_sms/wizard/sms_composer.py

export interface MassSmsTraceValues {
  readonly massMailingId: number;
  readonly model: string;
  readonly resId: number;
  readonly smsCode: string;
  readonly smsNumber: string;
  readonly smsTrackerIds: readonly [{ readonly smsUuid: string }];
  readonly traceType: 'sms';
  readonly failureType?: string;
  readonly traceStatus?: 'error' | 'cancel';
}

/** `_get_unsubscribe_info` (sms_composer.py:32-34). */
export function getUnsubscribeInfo(url: string): string {
  return `STOP SMS: ${url}`;
}

/**
 * `_get_unsubscribe_url` (sms_composer.py:23-30): join base URL with the
 * sms unsubscribe path. The recipient-specific base URL is resolved by caller.
 */
export function getUnsubscribeUrl(baseUrl: string, mailingId: number, traceCode: string): string {
  const base = baseUrl.replace(/\/$/, '');
  return `${base}/sms/${mailingId}/${traceCode}`;
}

export interface PrepareMassSmsTraceInput {
  readonly mailingId: number;
  readonly resModel: string;
  readonly resId: number;
  readonly traceCode: string;
  readonly smsNumber: string;
  readonly smsUuid: string;
  readonly smsState: 'outgoing' | 'error' | 'canceled' | 'pending' | 'sent' | 'process';
  readonly failureType?: string | false;
  readonly massSmsAllowUnsubscribe: boolean;
  readonly unsubscribeBaseUrl: string;
  readonly body: string | null;
}

export interface PrepareMassSmsTraceResult {
  readonly traceValues: MassSmsTraceValues;
  readonly body: string | null;
}

/**
 * `_prepare_mass_sms_trace_values` (sms_composer.py:36-59).
 * Returns trace values and the (possibly augmented) body. The caller creates
 * the trace and the SMS record.
 */
export function prepareMassSmsTraceValues(
  input: PrepareMassSmsTraceInput,
): PrepareMassSmsTraceResult {
  const traceValues: {
    massMailingId: number;
    model: string;
    resId: number;
    smsCode: string;
    smsNumber: string;
    smsTrackerIds: [{ smsUuid: string }];
    traceType: 'sms';
    failureType?: string;
    traceStatus?: 'error' | 'cancel';
  } = {
    massMailingId: input.mailingId,
    model: input.resModel,
    resId: input.resId,
    smsCode: input.traceCode,
    smsNumber: input.smsNumber,
    smsTrackerIds: [{ smsUuid: input.smsUuid }],
    traceType: 'sms',
  };

  let body = input.body;
  if (input.smsState === 'error') {
    if (input.failureType) {
      traceValues.failureType = input.failureType;
    }
    traceValues.traceStatus = 'error';
  } else if (input.smsState === 'canceled') {
    if (input.failureType) {
      traceValues.failureType = input.failureType;
    }
    traceValues.traceStatus = 'cancel';
  } else if (input.massSmsAllowUnsubscribe) {
    const unsubscribeUrl = getUnsubscribeUrl(
      input.unsubscribeBaseUrl,
      input.mailingId,
      input.traceCode,
    );
    const stopSms = getUnsubscribeInfo(unsubscribeUrl);
    body = `${body ?? ''}\n${stopSms}`;
  }

  return { traceValues, body };
}

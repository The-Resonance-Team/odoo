import { describe, expect, it } from 'bun:test';

import {
  getUnsubscribeInfo,
  getUnsubscribeUrl,
  prepareMassSmsTraceValues,
  TEXT_URL_REGEX,
  updateBodyShortLinks,
} from '../index';

describe('sms composer helpers', () => {
  it('builds unsubscribe url and info', () => {
    expect(getUnsubscribeUrl('https://example.com', 10, 'abc')).toBe(
      'https://example.com/sms/10/abc',
    );
    expect(getUnsubscribeInfo('https://example.com/sms/10/abc')).toBe(
      'STOP SMS: https://example.com/sms/10/abc',
    );
  });

  it('prepares mass sms trace values for outgoing with unsubscribe', () => {
    const result = prepareMassSmsTraceValues({
      mailingId: 10,
      resModel: 'res.partner',
      resId: 77,
      traceCode: 'abc',
      smsNumber: '+32456000000',
      smsUuid: 'uuid-1',
      smsState: 'outgoing',
      massSmsAllowUnsubscribe: true,
      unsubscribeBaseUrl: 'https://example.com',
      body: 'Hello',
    });
    expect(result.traceValues).toEqual({
      massMailingId: 10,
      model: 'res.partner',
      resId: 77,
      smsCode: 'abc',
      smsNumber: '+32456000000',
      smsTrackerIds: [{ smsUuid: 'uuid-1' }],
      traceType: 'sms',
    });
    expect(result.body).toBe('Hello\nSTOP SMS: https://example.com/sms/10/abc');
  });

  it('marks error/canceled traces and does not append unsubscribe', () => {
    const error = prepareMassSmsTraceValues({
      mailingId: 1,
      resModel: 'res.partner',
      resId: 2,
      traceCode: 'xyz',
      smsNumber: 'n',
      smsUuid: 'u',
      smsState: 'error',
      failureType: 'sms_credit',
      massSmsAllowUnsubscribe: true,
      unsubscribeBaseUrl: 'https://example.com',
      body: 'Hi',
    });
    expect(error.traceValues.failureType).toBe('sms_credit');
    expect(error.traceValues.traceStatus).toBe('error');
    expect(error.body).toBe('Hi');

    const canceled = prepareMassSmsTraceValues({
      mailingId: 1,
      resModel: 'res.partner',
      resId: 2,
      traceCode: 'xyz',
      smsNumber: 'n',
      smsUuid: 'u',
      smsState: 'canceled',
      failureType: 'sms_blacklist',
      massSmsAllowUnsubscribe: true,
      unsubscribeBaseUrl: 'https://example.com',
      body: 'Hi',
    });
    expect(canceled.traceValues.traceStatus).toBe('cancel');
  });
});

describe('sms short link update', () => {
  it('appends /s/<id> to tracker links only', () => {
    const body = 'Visit https://example.com/r/abc123 and https://other.com/x';
    const updated = updateBodyShortLinks({
      id: 55,
      body,
      hasMailing: true,
      baseUrl: 'https://example.com',
    });
    expect(updated).toBe('Visit https://example.com/r/abc123/s/55 and https://other.com/x');
  });

  it('returns original body when no mailing or no body', () => {
    expect(
      updateBodyShortLinks({ id: 1, body: 'x', hasMailing: false, baseUrl: 'https://x' }),
    ).toBe('x');
    expect(
      updateBodyShortLinks({ id: 1, body: null, hasMailing: true, baseUrl: 'https://x' }),
    ).toBeNull();
  });

  it('exposes TEXT_URL_REGEX', () => {
    expect('https://a.b/c'.match(TEXT_URL_REGEX)?.[0]).toBe('https://a.b/c');
  });
});

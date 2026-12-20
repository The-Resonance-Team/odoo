import { describe, expect, test } from 'bun:test';

import {
  NEMHANDEL_ALTERNATIVE_SERVICE_ERROR,
  NEMHANDEL_PROXY_ERRORS,
  isNemhandelResponseStatus,
  nemhandelEndpointCheckPlan,
  nemhandelParticipantStateUpdate,
  nemhandelProxyErrorMessage,
  nemhandelProxyIdentification,
  nemhandelResponseLogMessage,
  nemhandelResponseTargets,
  nemhandelVerificationCodeError,
} from '../index';

describe('Nemhandel proxy errors', () => {
  test('known codes map to their message', () => {
    expect(
      nemhandelProxyErrorMessage({
        hasError: true,
        code: 'code_incorrect',
        subject: null,
        dataMessage: null,
      }),
    ).toBe('The verification code is not correct');
    expect(NEMHANDEL_PROXY_ERRORS['code_expired']).toBe(
      'This verification code has expired. Please request a new one.',
    );
    expect(NEMHANDEL_PROXY_ERRORS['too_many_attempts']).toBe(
      'Too many attempts to request an SMS code. Please try again later.',
    );
  });

  test('subject, data message, then connection error are the fallbacks', () => {
    const base = { hasError: true, code: 'other' };
    expect(nemhandelProxyErrorMessage({ ...base, subject: 'Subject', dataMessage: 'Data' })).toBe(
      'Subject',
    );
    expect(nemhandelProxyErrorMessage({ ...base, subject: null, dataMessage: 'Data' })).toBe(
      'Data',
    );
    expect(nemhandelProxyErrorMessage({ ...base, subject: null, dataMessage: null })).toBe(
      'Connection error, please try again later.',
    );
    expect(
      nemhandelProxyErrorMessage({ hasError: false, code: null, subject: null, dataMessage: null }),
    ).toBeNull();
  });

  test('the alternative-service message is the Odoo text', () => {
    expect(NEMHANDEL_ALTERNATIVE_SERVICE_ERROR).toBe(
      'A participant with these details has already been registered on the network. ' +
        'If you have previously registered to an alternative Nemhandel service, please deregister',
    );
  });
});

describe('Nemhandel registration decisions', () => {
  test('the proxy identification needs both endpoint parts', () => {
    expect(
      nemhandelProxyIdentification({ identifierType: '0184', identifierValue: '123' }),
    ).toEqual({ identification: '0184:123', error: null });
    expect(nemhandelProxyIdentification({ identifierType: null, identifierValue: '123' })).toEqual({
      identification: null,
      error: 'Please fill in the Identifier Type and Value.',
    });
  });

  test('only not_registered, receiver and rejected are stored', () => {
    expect(nemhandelParticipantStateUpdate('receiver')).toBe('receiver');
    expect(nemhandelParticipantStateUpdate('rejected')).toBe('rejected');
    expect(nemhandelParticipantStateUpdate('not_registered')).toBe('not_registered');
    expect(nemhandelParticipantStateUpdate('in_verification')).toBeNull();
    expect(nemhandelParticipantStateUpdate(null)).toBeNull();
  });

  test('the verification code checks run in Odoo order', () => {
    expect(
      nemhandelVerificationCodeError({ proxyState: 'receiver', code: null, warningCode: null }),
    ).toBe(
      "Please first verify your phone number by clicking on 'Send a registration code by SMS'.",
    );
    expect(
      nemhandelVerificationCodeError({
        proxyState: 'in_verification',
        code: '123',
        warningCode: null,
      }),
    ).toBe('The verification code should contain six digits.');
    expect(
      nemhandelVerificationCodeError({
        proxyState: 'in_verification',
        code: '123456',
        warningCode: 'code_expired',
      }),
    ).toBe('This verification code has expired. Please request a new one.');
    expect(
      nemhandelVerificationCodeError({
        proxyState: 'in_verification',
        code: '123456',
        warningCode: 'unknown',
      }),
    ).toBe('Connection error, please try again later.');
    expect(
      nemhandelVerificationCodeError({
        proxyState: 'in_verification',
        code: '123456',
        warningCode: null,
      }),
    ).toBeNull();
  });

  test('the endpoint check defaults the sending method when valid', () => {
    expect(
      nemhandelEndpointCheckPlan({
        oldState: 'not_valid',
        newState: 'valid',
        invoiceSendingMethod: null,
      }),
    ).toEqual({
      verificationState: 'valid',
      invoiceSendingMethod: 'nemhandel',
      trackedChange: true,
    });
    expect(
      nemhandelEndpointCheckPlan({
        oldState: 'valid',
        newState: 'valid',
        invoiceSendingMethod: 'email',
      }),
    ).toEqual({ verificationState: 'valid', invoiceSendingMethod: 'email', trackedChange: false });
    expect(
      nemhandelEndpointCheckPlan({
        oldState: null,
        newState: 'not_valid',
        invoiceSendingMethod: null,
      }),
    ).toEqual({
      verificationState: 'not_valid',
      invoiceSendingMethod: null,
      trackedChange: true,
    });
  });
});

describe('Nemhandel business responses', () => {
  test('only moves with a uuid and a response-capable partner are targeted', () => {
    expect(
      nemhandelResponseTargets([
        { messageUuid: 'a', partnerResponseSupport: true },
        { messageUuid: null, partnerResponseSupport: true },
        { messageUuid: 'c', partnerResponseSupport: false },
      ]),
    ).toEqual([{ messageUuid: 'a', partnerResponseSupport: true }]);
  });

  test('only BusinessAccept and BusinessReject are response statuses', () => {
    expect(isNemhandelResponseStatus('BusinessAccept')).toBe(true);
    expect(isNemhandelResponseStatus('BusinessReject')).toBe(true);
    expect(isNemhandelResponseStatus('TechnicalReject')).toBe(false);
  });

  test('response log bodies distinguish proxy, server and success', () => {
    expect(
      nemhandelResponseLogMessage({ status: 'BusinessReject', error: 'boom', source: 'proxy' }),
    ).toBe(
      "An error occurred with the Nemhandel proxy while responding to this invoice's expeditor.<br>Response: BusinessReject - boom",
    );
    expect(
      nemhandelResponseLogMessage({ status: 'BusinessAccept', error: 'boom', source: 'server' }),
    ).toBe(
      "An error occurred with the Nemhandel server while responding to this invoice's expeditor.<br>Status: BusinessAccept - boom",
    );
    expect(
      nemhandelResponseLogMessage({ status: 'BusinessAccept', error: null, source: 'success' }),
    ).toBe(
      'A Nemhandel response was sent to the Nemhandel Access Point declaring you accepted this document.',
    );
    expect(
      nemhandelResponseLogMessage({ status: 'BusinessReject', error: null, source: 'success' }),
    ).toBe(
      'A Nemhandel response was sent to the Nemhandel Access Point declaring you rejected this document.',
    );
  });
});

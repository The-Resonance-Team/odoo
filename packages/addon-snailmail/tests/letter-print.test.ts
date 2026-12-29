import { describe, expect, test } from 'bun:test';

import {
  computeLetterAcceptedNote,
  CRON_RETRY_ERROR_CODES,
  cronLettersDomain,
  INVALID_ADDRESS_MESSAGE,
  planCancel,
  planInvalidAddressUpdate,
  planPrintResponse,
  planPrintStart,
  shouldPrintLetters,
  shouldPrintSingleLetter,
  shouldStopCronAfter,
  splitLettersByAddress,
} from '@odoo/addon-snailmail';

const CREDITS_URL = 'https://iap.example/credits';

// Source: odoo-old/addons/snailmail/models/snailmail_letter.py:373-491.
describe('splitting letters by address', () => {
  // :373-380, :493-497.
  const complete = { id: 1, street: 'Main 1', city: 'Town', zip: '123', countryId: 5 };
  const incomplete = { id: 2, street: 'Main 2', city: 'Town', zip: '', countryId: 5 };

  test('separates complete from incomplete addresses', () => {
    expect(splitLettersByAddress([complete, incomplete])).toEqual({
      valid: [complete],
      invalid: [incomplete],
    });
  });

  test('prints only when there are valid letters and immediate is set', () => {
    expect(shouldPrintLetters(1, true)).toBe(true);
    expect(shouldPrintLetters(0, true)).toBe(false);
    expect(shouldPrintLetters(1, false)).toBe(false);
  });

  test('a batch goes through the cron instead', () => {
    // :466.
    expect(shouldPrintSingleLetter(1)).toBe(true);
    expect(shouldPrintSingleLetter(2)).toBe(false);
  });
});

describe('letter state plans', () => {
  // :382-395.
  test('an invalid address is an error with an exception notification', () => {
    expect(planInvalidAddressUpdate()).toEqual({
      letter: {
        state: 'error',
        errorCode: 'MISSING_REQUIRED_FIELDS',
        infoMsg: INVALID_ADDRESS_MESSAGE,
      },
      notification: {
        notificationStatus: 'exception',
        failureType: 'sn_fields',
        failureReason: INVALID_ADDRESS_MESSAGE,
      },
    });
    expect(INVALID_ADDRESS_MESSAGE).toBe('The address of the recipient is not complete');
  });

  // :458-462.
  test('printing starts from pending and ready', () => {
    expect(planPrintStart()).toEqual({
      letter: { state: 'pending' },
      notification: { notificationStatus: 'ready', failureType: null, failureReason: null },
    });
  });

  // :469-474.
  test('cancelling clears the error and cancels the notification', () => {
    expect(planCancel()).toEqual({
      letter: { state: 'canceled', errorCode: null },
      notification: { notificationStatus: 'canceled' },
    });
  });
});

describe('cron', () => {
  // :476-491.
  test('searches pending and retryable error letters', () => {
    expect(CRON_RETRY_ERROR_CODES).toEqual([
      'TRIAL_ERROR',
      'CREDIT_ERROR',
      'ATTACHMENT_ERROR',
      'MISSING_REQUIRED_FIELDS',
    ]);
    expect(cronLettersDomain()).toEqual([
      '|',
      ['state', '=', 'pending'],
      '&',
      ['state', '=', 'error'],
      [
        'error_code',
        'in',
        ['TRIAL_ERROR', 'CREDIT_ERROR', 'ATTACHMENT_ERROR', 'MISSING_REQUIRED_FIELDS'],
      ],
    ]);
  });

  test('a credit error stops the loop', () => {
    expect(shouldStopCronAfter({ errorCode: 'CREDIT_ERROR' })).toBe(true);
    expect(shouldStopCronAfter({ errorCode: 'TRIAL_ERROR' })).toBe(false);
    expect(shouldStopCronAfter({})).toBe(false);
  });
});

describe('print response', () => {
  // :397-456.
  test('the accepted note carries the tracking id', () => {
    expect(computeLetterAcceptedNote('SEND-1')).toBe(
      'The document has been accepted by postal service provider and is being processed.<br>The tracking id is SEND-1',
    );
  });

  test('a sent document marks the letter as processed', () => {
    const plan = planPrintResponse(
      {
        requestCode: 200,
        request: { documents: [{ letterId: 7, sent: true, sendId: 'SEND-1' }] },
      },
      CREDITS_URL,
    );
    expect(plan).toEqual({
      letters: [
        {
          letterId: 7,
          letter: {
            infoMsg:
              'The document has been accepted by postal service provider and is being processed.<br>The tracking id is SEND-1',
            letterUid: 'SEND-1',
            state: 'process',
            errorCode: null,
          },
          notification: {
            notificationStatus: 'process',
            failureType: null,
            failureReason: null,
          },
        },
      ],
      successNotifications: 1,
      noCreditNotifications: 0,
    });
  });

  test('a rejected document maps a known error code', () => {
    const plan = planPrintResponse(
      {
        requestCode: 200,
        request: { documents: [{ letterId: 7, sent: false, error: 'FORMAT_ERROR' }] },
      },
      CREDITS_URL,
    );
    expect(plan.letters).toHaveLength(1);
    expect(plan.letters[0]).toEqual({
      letterId: 7,
      letter: {
        infoMsg:
          'An error occurred when sending the document by post.<br>Error: The attachment of the letter could not be sent. Please check its content and contact the support if the problem persists.',
        state: 'error',
        errorCode: 'FORMAT_ERROR',
      },
      notification: {
        notificationStatus: 'exception',
        failureType: 'sn_format',
        failureReason:
          'An error occurred when sending the document by post.<br>Error: The attachment of the letter could not be sent. Please check its content and contact the support if the problem persists.',
      },
    });
  });

  test('an unknown error code becomes UNKNOWN_ERROR', () => {
    const plan = planPrintResponse(
      {
        requestCode: 200,
        request: { documents: [{ letterId: 7, sent: false, error: 'SOMETHING' }] },
      },
      CREDITS_URL,
    );
    expect(plan.letters[0].letter.errorCode).toBe('UNKNOWN_ERROR');
    expect(plan.letters[0].notification.failureType).toBe('sn_error');
  });

  test('a non-200 response uses the response reason', () => {
    const plan = planPrintResponse(
      { requestCode: 500, reason: 'CREDIT_ERROR', request: { documents: [{ letterId: 7 }] } },
      CREDITS_URL,
    );
    expect(plan.letters[0].letter.errorCode).toBe('CREDIT_ERROR');
    expect(plan.letters[0].notification.failureType).toBe('sn_credit');
    expect(plan.noCreditNotifications).toBe(1);
  });

  test('counts every sent and every credit error document', () => {
    const plan = planPrintResponse(
      {
        requestCode: 200,
        request: {
          documents: [
            { letterId: 1, sent: true, sendId: 'A' },
            { letterId: 2, sent: true, sendId: 'B' },
            { letterId: 3, sent: false, error: 'CREDIT_ERROR' },
          ],
        },
      },
      CREDITS_URL,
    );
    expect(plan.letters.map((entry) => entry.letterId)).toEqual([1, 2, 3]);
    expect(plan.successNotifications).toBe(2);
    expect(plan.noCreditNotifications).toBe(1);
  });
});

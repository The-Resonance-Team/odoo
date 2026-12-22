import { describe, expect, test } from 'bun:test';

import {
  cancelResponsePlan,
  checkDuplicateIrnMismatch,
  connectionErrors,
  EDI_ERROR_CODES,
  formatErrors,
  hasErrorCode,
  iapBuyCreditsMessage,
  missingTokenErrors,
  planSendError,
  shouldRefetchIrn,
} from '@odoo/addon-l10n-in-edi';

// Ported from odoo-old/addons/l10n_in_edi/models/account_move.py:224-357,
// 359-437, 789-848 and odoo-old/addons/l10n_in/models/account_invoice.py:
// 595-602 (Odoo 20 @ 67611077d3ee).

describe('error formatting', () => {
  test('one HTML line per error, Python None rendering', () => {
    expect(
      formatErrors([
        { code: '2150', message: 'Duplicate IRN' },
        { code: '404', message: 'Offline' },
        { code: null, message: null },
      ]),
    ).toBe('[2150] Duplicate IRN<br/>[404] Offline<br/>[None] None');
    expect(formatErrors([])).toBe('');
  });

  test('hasErrorCode', () => {
    const errors = [{ code: '2150', message: 'x' }];
    expect(hasErrorCode(errors, EDI_ERROR_CODES.duplicateIrn)).toBe(true);
    expect(hasErrorCode(errors, '9999')).toBe(false);
    expect(hasErrorCode([], '2150')).toBe(false);
  });
});

describe('planSendError', () => {
  test('a connection error is a retryable warning', () => {
    const plan = planSendError([{ code: '404', message: 'temporarily down' }]);
    expect(plan.message).toBe('[404] temporarily down');
    expect(plan.messages).toEqual(['[404] temporarily down']);
    expect(plan.retry).toBe(true);
    expect(plan.noCredit).toBe(false);
  });

  test('a timeout is retryable too', () => {
    expect(planSendError([{ code: 'timeout', message: 'late' }]).retry).toBe(true);
  });

  test('a no-credit error is flagged and a plain error is not retryable', () => {
    expect(planSendError([{ code: 'no-credit', message: 'buy' }])).toMatchObject({
      retry: false,
      noCredit: true,
    });
    expect(planSendError([{ code: '2150', message: 'dup' }])).toMatchObject({
      retry: false,
      noCredit: false,
    });
  });

  test('only a 2150 error asks for the existing IRN', () => {
    expect(shouldRefetchIrn([{ code: '2150', message: 'dup' }])).toBe(true);
    expect(shouldRefetchIrn([{ code: '404', message: 'offline' }])).toBe(false);
  });
});

describe('checkDuplicateIrnMismatch', () => {
  const generated = { BuyerDtls: { GSTIN: '24ABCPM8965E1ZE' }, ValDtls: { TotInvVal: 1180 } };

  test('matching buyer and value within one unit pass', () => {
    expect(
      checkDuplicateIrnMismatch({
        decoded: { BuyerDtls: { Gstin: '24ABCPM8965E1ZE' }, ValDtls: { TotInvVal: 1179.5 } },
        generated,
      }),
    ).toEqual([]);
  });

  test('the tolerance bounds are strict', () => {
    for (const value of [1181, 1179]) {
      expect(
        checkDuplicateIrnMismatch({
          decoded: { BuyerDtls: { Gstin: '24ABCPM8965E1ZE' }, ValDtls: { TotInvVal: value } },
          generated,
        }),
      ).toHaveLength(1);
    }
  });

  test('reports a buyer mismatch', () => {
    expect(
      checkDuplicateIrnMismatch({
        decoded: { BuyerDtls: { Gstin: '27AAA' }, ValDtls: { TotInvVal: 1180 } },
        generated,
      }),
    ).toEqual([
      {
        code: '2150',
        message:
          'Duplicate IRN found for this invoice, but the buyer details or invoice values do not match.',
      },
    ]);
  });

  test('missing decoded values fail closed', () => {
    expect(
      checkDuplicateIrnMismatch({ decoded: { BuyerDtls: {}, ValDtls: {} }, generated }),
    ).toHaveLength(1);
  });
});

describe('cancelResponsePlan', () => {
  test('a response without an error key proceeds', () => {
    expect(cancelResponsePlan({ data: {} })).toEqual({
      proceed: true,
      alreadyCancelled: false,
      noCredit: false,
      errorMessage: null,
    });
  });

  test('9999 is treated as an already cancelled success', () => {
    expect(cancelResponsePlan({ error: [{ code: '9999', message: 'cancelled' }] })).toEqual({
      proceed: true,
      alreadyCancelled: true,
      noCredit: false,
      errorMessage: null,
    });
  });

  test('no-credit stops with the credits message', () => {
    expect(cancelResponsePlan({ error: [{ code: 'no-credit', message: 'buy' }] })).toEqual({
      proceed: false,
      alreadyCancelled: false,
      noCredit: true,
      errorMessage: null,
    });
  });

  test('other errors are formatted and block the success path', () => {
    expect(cancelResponsePlan({ error: [{ code: '500', message: 'boom' }] })).toEqual({
      proceed: false,
      alreadyCancelled: false,
      noCredit: false,
      errorMessage: '[500] boom',
    });
  });

  test('an empty error list still blocks, like "error" in response', () => {
    expect(cancelResponsePlan({ error: [] }).proceed).toBe(false);
  });
});

describe('message builders', () => {
  test('the IAP buy-credits HTML', () => {
    expect(iapBuyCreditsMessage('https://iap.example/credits')).toBe(
      '<p><b>You have insufficient credits to send this document!</b></p>' +
        '<p>Please buy more credits and retry:  <a href="https://iap.example/credits">Buy Credits</a></p>',
    );
  });

  test('the missing-token and connection responses', () => {
    expect(missingTokenErrors()).toEqual([
      { code: '0', message: 'Ensure GST Number set on company setting and API are Verified.' },
    ]);
    expect(connectionErrors()).toEqual([
      {
        code: '404',
        message:
          'Unable to connect to the online E-invoice service.The web service may be temporary down. Please try again in a moment.',
      },
    ]);
  });
});

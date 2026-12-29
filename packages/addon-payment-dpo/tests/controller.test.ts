import { describe, expect, test } from 'bun:test';

import {
  DPO_RETURN_URL,
  buildVerifyTokenPayload,
  mergeVerifiedData,
  planVerifyAndProcess,
} from '../index';

// Transcribed from odoo-old/addons/payment_dpo/controllers/main.py (pinned
// 67611077d3ee).

describe('DPO_RETURN_URL', () => {
  test('is the redirect route', () => {
    expect(DPO_RETURN_URL).toBe('/payment/dpo/return');
  });
});

describe('buildVerifyTokenPayload', () => {
  test('builds the verifyToken request', () => {
    // Lines 47-54.
    expect(buildVerifyTokenPayload('1A2Z3E4R', 'tok')).toBe(
      '<?xml version="1.0" encoding="utf-8"?><API3G><CompanyToken>1A2Z3E4R</CompanyToken><Request>verifyToken</Request><TransactionToken>tok</TransactionToken></API3G>',
    );
  });

  test('a missing token interpolates as None', () => {
    expect(buildVerifyTokenPayload('1A2Z3E4R', null)).toContain(
      '<TransactionToken>None</TransactionToken>',
    );
  });
});

describe('planVerifyAndProcess', () => {
  test('a valid redirect notification is verified', () => {
    // tests/test_processing_flows.py:54-64: a valid notification is processed.
    const plan = planVerifyAndProcess({
      paymentData: { TransactionToken: 'tok', CompanyRef: 'Test Transaction' },
      transaction: { providerReference: 'tok', companyToken: '1A2Z3E4R' },
    });
    expect(plan.action).toBe('verify');
    if (plan.action === 'verify') {
      expect(plan.transactionToken).toBe('tok');
      expect(plan.payload).toBe(buildVerifyTokenPayload('1A2Z3E4R', 'tok'));
    }
  });

  test('no matching transaction ignores the notification', () => {
    // Lines 36-38.
    expect(
      planVerifyAndProcess({ paymentData: { TransactionToken: 'tok' }, transaction: null }),
    ).toEqual({ action: 'ignore', reason: 'no-transaction' });
  });

  test('a mismatching token is ignored', () => {
    // Lines 40-43.
    expect(
      planVerifyAndProcess({
        paymentData: { TransactionToken: 'other' },
        transaction: { providerReference: 'stored', companyToken: 'c' },
      }),
    ).toEqual({ action: 'ignore', reason: 'token-mismatch' });
  });

  test('a missing token mismatches a stored one', () => {
    // data.get("TransactionToken") is None, which differs from "stored".
    expect(
      planVerifyAndProcess({
        paymentData: {},
        transaction: { providerReference: 'stored', companyToken: 'c' },
      }),
    ).toEqual({ action: 'ignore', reason: 'token-mismatch' });
  });

  test('no stored token skips the mismatch check', () => {
    // An empty provider_reference is false in Odoo.
    for (const providerReference of [null, '']) {
      const plan = planVerifyAndProcess({
        paymentData: { TransactionToken: 'new' },
        transaction: { providerReference, companyToken: 'c' },
      });
      expect(plan.action).toBe('verify');
    }
  });
});

describe('mergeVerifiedData', () => {
  test('verified values win and keep the original key order', () => {
    // Line 59: data.update(verified_data).
    const paymentData = { a: '1', b: '2' };
    const merged = mergeVerifiedData(paymentData, { b: '3', c: '4' });
    expect(merged).toEqual({ a: '1', b: '3', c: '4' });
    expect(Object.keys(merged)).toEqual(['a', 'b', 'c']);
    expect(paymentData).toEqual({ a: '1', b: '2' });
  });
});

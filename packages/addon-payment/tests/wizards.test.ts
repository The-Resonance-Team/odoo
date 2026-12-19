import { describe, expect, test } from 'bun:test';

import {
  buildPaymentLink,
  checkCaptureConstraints,
  computeAmountToCapture,
  computeAuthorizedAmount,
  computeAvailableAmount,
  computeCapturedAmount,
  computeHasDraftChildren,
  computeHasRemainingAmount,
  computeSupportPartialCapture,
  computeVoidedAmount,
  computeWarningMessage,
  computeCompanyId,
  isAmountToCaptureValid,
  planCapture,
  prepareAccessToken,
  prepareAnchor,
  prepareQueryParams,
  prepareUrl,
  urlEncodeQuery,
  generateAccessToken,
  type CaptureChildTransaction,
  type CaptureTransaction,
} from '../index';

// Source: addons/payment/wizards/payment_capture_wizard.py and
// payment_link_wizard.py.

function tx(
  id: number,
  amount: number,
  overrides: Partial<CaptureTransaction> = {},
): CaptureTransaction {
  return {
    id,
    amount,
    state: 'authorized',
    operation: 'online_direct',
    providerSupportManualCapture: 'partial',
    primaryPaymentMethodSupportManualCapture: 'partial',
    childTransactionIds: [],
    ...overrides,
  };
}

function child(
  id: number,
  sourceTransactionId: number,
  amount: number,
  state: CaptureChildTransaction['state'] = 'done',
): CaptureChildTransaction {
  return { id, sourceTransactionId, amount, state, operation: 'online_direct' };
}

describe('capture wizard computes (payment_capture_wizard.py)', () => {
  test('authorized, captured, voided and available amounts', () => {
    const transactions = [
      tx(1, 100, { state: 'done', childTransactionIds: [] }),
      tx(2, 50, { childTransactionIds: [10, 11] }),
    ];
    const children = [child(10, 2, 20, 'done'), child(11, 2, 5, 'cancel')];
    const authorized = computeAuthorizedAmount(transactions);
    const captured = computeCapturedAmount(transactions, children);
    const voided = computeVoidedAmount(children);
    expect(authorized).toBe(150);
    expect(captured).toBe(120);
    expect(voided).toBe(5);
    expect(computeAvailableAmount(authorized, captured, voided)).toBe(25);
    expect(computeAmountToCapture(25)).toBe(25);
  });

  test('a done source with children is not a full capture', () => {
    const transactions = [tx(1, 100, { state: 'done', childTransactionIds: [10] })];
    expect(computeCapturedAmount(transactions, [])).toBe(0);
  });

  test('amount validity is strictly positive and bounded', () => {
    expect(isAmountToCaptureValid(0, 100)).toBe(false);
    expect(isAmountToCaptureValid(100, 100)).toBe(true);
    expect(isAmountToCaptureValid(101, 100)).toBe(false);
  });

  test('partial capture support comes from provider and primary method', () => {
    expect(computeSupportPartialCapture([tx(1, 10), tx(2, 20)])).toBe(true);
    expect(
      computeSupportPartialCapture([
        tx(1, 10),
        tx(2, 20, { providerSupportManualCapture: 'full_only' }),
      ]),
    ).toBe(false);
    expect(
      computeSupportPartialCapture([
        tx(1, 10, { primaryPaymentMethodSupportManualCapture: 'none' }),
      ]),
    ).toBe(false);
    expect(computeSupportPartialCapture([])).toBe(true);
  });

  test('draft children and remaining amounts', () => {
    expect(computeHasDraftChildren([child(1, 1, 5, 'draft')])).toBe(true);
    expect(computeHasDraftChildren([child(1, 1, 5, 'done')])).toBe(false);
    expect(computeHasRemainingAmount(50, 100)).toBe(true);
    expect(computeHasRemainingAmount(100, 100)).toBe(false);
  });

  test('capture constraints', () => {
    expect(
      checkCaptureConstraints({
        amountToCapture: 0,
        availableAmount: 100,
        supportPartialCapture: true,
        formattedAvailableAmount: '€100.00',
      }),
    ).toBe('The amount to capture must be positive and cannot be superior to €100.00.');
    expect(
      checkCaptureConstraints({
        amountToCapture: 50,
        availableAmount: 100,
        supportPartialCapture: false,
        formattedAvailableAmount: '€100.00',
      }),
    ).toContain('can only be captured in full');
    expect(
      checkCaptureConstraints({
        amountToCapture: 100,
        availableAmount: 100,
        supportPartialCapture: false,
        formattedAvailableAmount: '€100.00',
      }),
    ).toBeNull();
    expect(
      checkCaptureConstraints({
        amountToCapture: 50,
        availableAmount: 100,
        supportPartialCapture: true,
        formattedAvailableAmount: '€100.00',
      }),
    ).toBeNull();
  });
});

describe('capture action distribution (payment_capture_wizard.py:135-168)', () => {
  const transactions = [tx(1, 100), tx(2, 50), tx(3, 25, { state: 'pending' })];
  const children = [child(10, 1, 30, 'done')];

  test('captures the remaining amount then stops', () => {
    expect(
      planCapture({
        transactions,
        children,
        amountToCapture: 50,
        voidRemainingAmount: false,
        currencyRounding: 0.01,
      }),
    ).toEqual([{ transactionId: 1, captureAmount: 50, voidAmount: 0 }]);
  });

  test('voids the remaining source amount when requested', () => {
    expect(
      planCapture({
        transactions,
        children,
        amountToCapture: 50,
        voidRemainingAmount: true,
        currencyRounding: 0.01,
      }),
    ).toEqual([
      { transactionId: 1, captureAmount: 50, voidAmount: 20 },
      { transactionId: 2, captureAmount: 0, voidAmount: 50 },
    ]);
  });

  test('spreads a large capture across the authorized transactions', () => {
    expect(
      planCapture({
        transactions,
        children,
        amountToCapture: 120,
        voidRemainingAmount: false,
        currencyRounding: 0.01,
      }),
    ).toEqual([
      { transactionId: 1, captureAmount: 70, voidAmount: 0 },
      { transactionId: 2, captureAmount: 50, voidAmount: 0 },
    ]);
  });

  test('only authorized transactions are planned', () => {
    expect(
      planCapture({
        transactions,
        children,
        amountToCapture: 200,
        voidRemainingAmount: false,
        currencyRounding: 0.01,
      }).map((entry) => entry.transactionId),
    ).toEqual([1, 2]);
  });

  test('the source remaining amount is rounded at the currency rounding', () => {
    expect(
      planCapture({
        transactions: [tx(1, 10.129)],
        children: [],
        amountToCapture: 10.13,
        voidRemainingAmount: false,
        currencyRounding: 0.01,
      }),
    ).toEqual([{ transactionId: 1, captureAmount: 10.13, voidAmount: 0 }]);
  });
});

describe('payment link wizard (payment_link_wizard.py)', () => {
  test('a negative amount warns', () => {
    expect(computeWarningMessage(-1)).toContain('positive amount');
    expect(computeWarningMessage(0)).toBe('');
    expect(computeWarningMessage(10)).toBe('');
  });

  test('company id follows the related document', () => {
    expect(computeCompanyId(5)).toBe(5);
    expect(computeCompanyId(null)).toBeNull();
    expect(computeCompanyId(undefined)).toBeNull();
  });

  test('the link targets the pay route', () => {
    expect(prepareUrl('https://shop.test')).toBe('https://shop.test/payment/pay');
  });

  test('query parameters keep Odoo keys and False ids', () => {
    expect(
      prepareQueryParams({
        amount: 100,
        accessToken: 'abc',
        currencyId: null,
        partnerId: 3,
        companyId: null,
      }),
    ).toEqual({
      amount: 100,
      access_token: 'abc',
      currency_id: false,
      partner_id: 3,
      company_id: false,
    });
  });

  test('urllib urlencode semantics are kept', () => {
    expect(urlEncodeQuery({ a: 'x y', b: 1, c: true, d: null })).toBe('a=x+y&b=1&c=True&d=None');
    expect(urlEncodeQuery({ amount: 1111.11, access_token: 'abc' })).toBe(
      'amount=1111.11&access_token=abc',
    );
    expect(urlEncodeQuery({ special: "a*b~c!'()" })).toBe('special=a%2Ab~c%21%27%28%29');
  });

  test('the link keeps an existing query string and anchor', () => {
    expect(buildPaymentLink('https://x.test/pay', { a: 'b' })).toBe('https://x.test/pay?a=b');
    expect(buildPaymentLink('https://x.test/pay?x=1', { a: 'b' }, '#top')).toBe(
      'https://x.test/pay?x=1&a=b#top',
    );
    expect(prepareAnchor()).toBe('');
  });

  test('the access token uses partner, amount and currency', () => {
    expect(prepareAccessToken('secret', 3, 100, 2)).toBe(
      generateAccessToken('secret', [3, 100, 2]),
    );
  });
});

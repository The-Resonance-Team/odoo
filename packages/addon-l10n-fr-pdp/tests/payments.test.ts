import { describe, expect, test } from 'bun:test';

import {
  roundFormatNumber2,
  isFullyPaid,
  TaxDetailGroup,
  PaymentCharacteristic,
  getPaymentsDataFullyPaid,
  getPaymentsData,
  getForcedPaidAmount,
  getBaseResponseInfo,
  formatListNames,
  getResponseSendError,
} from '../index';

describe('number formatting (pdp_response_wizard.py:270-284)', () => {
  test('roundFormatNumber2 rounds half-up and keeps two decimals', () => {
    expect(roundFormatNumber2(1.005)).toBe('1.01');
    expect(roundFormatNumber2(1.234)).toBe('1.23');
    expect(roundFormatNumber2(-1.5)).toBe('-1.50');
    expect(roundFormatNumber2(0)).toBe('0.00');
    expect(roundFormatNumber2(null)).toBeNull();
  });

  test('isFullyPaid compares the paid amount with the total', () => {
    const base = {
      paymentState: 'paid',
      paidAmount: 100,
      amountTotalSigned: 100,
      currencyRounding: 0.01,
    };
    expect(isFullyPaid(base)).toBe(true);
    expect(isFullyPaid({ ...base, paidAmount: 99.99 })).toBe(false);
    expect(isFullyPaid({ ...base, paymentState: 'partial' })).toBe(false);
    expect(isFullyPaid({ ...base, amountTotalSigned: -100, paidAmount: -100 })).toBe(true);
  });
});

describe('fully paid payment info (pdp_response_wizard.py:191-219)', () => {
  test('MEN for collected, ESC for early-payment discount', () => {
    expect(
      getPaymentsDataFullyPaid({
        taxDetails: [{ taxPercent: 20, baseAmount: 100, taxAmount: 20 }],
        epdTaxDetails: [{ taxPercent: 20, baseAmount: 10, taxAmount: 2 }],
        directionSign: 1,
      }),
    ).toEqual([
      {
        amount_changed: false,
        type_code: 'MEN',
        amount: '-120.00',
        currency: 'EUR',
        tax_percent: '20.00',
      },
      {
        amount_changed: false,
        type_code: 'ESC',
        amount: '12.00',
        currency: 'EUR',
        tax_percent: '20.00',
      },
    ]);
  });

  test('the sign follows the move direction', () => {
    const [collected, discounted] = getPaymentsDataFullyPaid({
      taxDetails: [{ taxPercent: 20, baseAmount: 100, taxAmount: 20 }],
      epdTaxDetails: [{ taxPercent: 20, baseAmount: 10, taxAmount: 2 }],
      directionSign: -1,
    });
    expect(collected.amount).toBe('120.00');
    expect(discounted.amount).toBe('-12.00');
  });
});

describe('partial payment info (pdp_response_wizard.py:222-267)', () => {
  const taxDetails: TaxDetailGroup[] = [{ taxPercent: 20, baseAmount: 100, taxAmount: 20 }];
  const base = {
    forcedAmount: null,
    fullyPaid: false,
    paidLifecycleTotalAmount: 0,
    taxDetails,
    alreadyCollectedAmounts: new Map<number, number>(),
    directionSign: 1,
    lifecycleResidual: -100,
    currencyRounding: 0.01,
    fullyPaidPayment: (): PaymentCharacteristic[] => [
      {
        amount_changed: false,
        type_code: 'MEN',
        amount: 'from-fully-paid',
        currency: 'EUR',
        tax_percent: null,
      },
    ],
  };

  test('a fully paid move without lifecycle uses the fully paid data', () => {
    expect(getPaymentsData({ ...base, fullyPaid: true })[0].amount).toBe('from-fully-paid');
    expect(
      getPaymentsData({ ...base, fullyPaid: true, paidLifecycleTotalAmount: 10 })[0]?.amount,
    ).not.toBe('from-fully-paid');
  });

  test('a positive collected amount cannot reduce a sale invoice', () => {
    expect(getPaymentsData({ ...base, forcedAmount: 50 })).toEqual([]);
  });

  test('a negative collected amount is spread over the taxes still to collect', () => {
    expect(
      getPaymentsData({
        ...base,
        forcedAmount: -50,
        alreadyCollectedAmounts: new Map([[20, 100]]),
      }),
    ).toEqual([
      {
        amount_changed: false,
        type_code: 'MEN',
        amount: '-50.00',
        currency: 'EUR',
        tax_percent: '20.00',
      },
    ]);
  });

  test('collection stops when the tax is covered', () => {
    const payments = getPaymentsData({ ...base, forcedAmount: -200 });
    expect(payments).toEqual([
      {
        amount_changed: false,
        type_code: 'MEN',
        amount: '-120.00',
        currency: 'EUR',
        tax_percent: '20.00',
      },
    ]);
  });

  test('amounts below the currency rounding are skipped', () => {
    expect(getPaymentsData({ ...base, forcedAmount: -0.001 })).toEqual([]);
  });
});

describe('forced amount (pdp_response_wizard.py:307-314)', () => {
  const base = {
    status: 'PD',
    moveCount: 1,
    fullyPaid: false,
    paidAmount: 50,
    amountTotal: 100,
    compareAmounts: (left: number, right: number) => (left < right ? -1 : left > right ? 1 : 0),
  };

  test('only a single partially paid EUR move forces the paid amount', () => {
    expect(getForcedPaidAmount(base)).toBe(50);
    expect(getForcedPaidAmount({ ...base, fullyPaid: true })).toBeNull();
    expect(getForcedPaidAmount({ ...base, moveCount: 2 })).toBeNull();
    expect(getForcedPaidAmount({ ...base, status: 'AP' })).toBeNull();
    expect(getForcedPaidAmount({ ...base, paidAmount: 100 })).toBeNull();
  });
});

describe('response base info and list formatting (pdp_response_wizard.py:324-326; odoo/tools/i18n.py)', () => {
  test('only truthy fields are kept', () => {
    expect(getBaseResponseInfo({ note: 'n', reasonCode: 'TX_TVA_ERR' })).toEqual({
      note: 'n',
      reason_code: 'TX_TVA_ERR',
    });
    expect(getBaseResponseInfo({ note: null, reasonCode: undefined })).toEqual({});
  });

  test('formatListNames uses the English style', () => {
    expect(formatListNames([])).toBe('');
    expect(formatListNames(['a'])).toBe('a');
    expect(formatListNames(['a', 'b'])).toBe('a and b');
    expect(formatListNames(['a', 'b', 'c'])).toBe('a, b, and c');
  });
});

describe('response send validation (pdp_response_wizard.py:285-341)', () => {
  const base = {
    status: 'PD',
    unsentMoveNames: [] as string[],
    reasonCode: 'X',
    note: 'N',
    notCancelledMoveNames: [] as string[],
    notApprovedMoveNames: [] as string[],
    forcedAmount: null as number | null,
    nonEurMove: false,
    untaxedMoveNames: [] as string[],
    upToDateMoveNames: [] as string[],
  };

  test('each guard returns Odoo message', () => {
    expect(getResponseSendError({ ...base, status: null })).toBe('Please select a Status.');
    expect(getResponseSendError({ ...base, unsentMoveNames: ['A', 'B', 'C'] })).toBe(
      'Some of the journal entries were not sent to the Approved Platform yet: A, B, and C',
    );
    expect(getResponseSendError({ ...base, status: 'refused', reasonCode: null })).toBe(
      'To refuse an invoice please select a Reason Code.',
    );
    expect(getResponseSendError({ ...base, status: 'refused', note: null })).toBe(
      'To refuse an invoice please enter a Note.',
    );
    expect(getResponseSendError({ ...base, status: 'suspended', reasonCode: null })).toBe(
      'To suspend an invoice please select a Reason Code.',
    );
    expect(getResponseSendError({ ...base, status: 'suspended', note: null })).toBe(
      'To suspend an invoice please enter a Note.',
    );
    expect(
      getResponseSendError({ ...base, status: 'cancelled', notCancelledMoveNames: ['A'] }),
    ).toBe('Some of the journal entries are not cancelled: A');
    expect(getResponseSendError({ ...base, status: 'refused', notCancelledMoveNames: ['A'] })).toBe(
      'Some of the journal entries are not cancelled: A',
    );
    expect(getResponseSendError({ ...base, status: 'AP', notApprovedMoveNames: ['A'] })).toBe(
      'Some of the journal entries are not posted: A',
    );
    expect(getResponseSendError({ ...base, nonEurMove: true })).toBe(
      'Only journal entries in currency EUR are supported.',
    );
    expect(getResponseSendError({ ...base, untaxedMoveNames: ['A'] })).toBe(
      'Some of the journal entries are without tax: A',
    );
    expect(getResponseSendError({ ...base, upToDateMoveNames: ['A'] })).toBe(
      'Some of the journal entries have no payments to send: A',
    );
    expect(
      getResponseSendError({ ...base, upToDateMoveNames: ['A'], forcedAmount: 10 }),
    ).toBeNull();
    expect(getResponseSendError(base)).toBeNull();
  });
});

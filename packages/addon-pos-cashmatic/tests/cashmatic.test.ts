import { describe, expect, test } from 'bun:test';

import {
  CASHMATIC_ACTIONABLE_PAYMENT_STATUSES,
  CASHMATIC_DEVICE_UNREACHABLE_MESSAGE,
  CASHMATIC_ERROR_TITLE,
  CASHMATIC_PAYMENT_PROVIDER,
  CASHMATIC_POLL_DELAY_MS,
  CASHMATIC_POS_DATA_FIELDS,
  CENTS_PER_UNIT,
  HTTP_PORT,
  HTTPS_PORT,
  POST_REQUESTS,
  buildCashmaticUrl,
  cashmaticCancellationFailedMessage,
  cashmaticDispenseErrorMessage,
  cashmaticErrorMessageForTransport,
  cashmaticHttpError,
  cashmaticMachineSelection,
  cashmaticPaymentFailedMessage,
  cashmaticPaymentKind,
  cashmaticPaymentOperation,
  cashmaticPosDataFields,
  cashmaticRequestAmount,
  cashmaticResponseErrorMessage,
  cashmaticTokenFromResponse,
  decideCashmaticPoll,
  findActionableCashmaticPaymentLine,
  fromCashmaticCents,
  isActionableCashmaticPaymentLine,
  isCashmaticAuthFailureStatus,
  isCashmaticTimeoutErrorName,
  shouldReportNotDispensed,
  toCashmaticCents,
} from '../index';

// Odoo 20 source: addons/pos_cashmatic/models/pos_payment_method.py,
// static/src/cashmatic_service.js, static/src/app/payment_cashmatic.js
// (pinned 67611077d3ee). The JS unit test at
// static/tests/cashmatic_service.test.js is the behavioral reference for the
// service decisions.

describe('constants (cashmatic_service.js)', () => {
  test('ports and endpoints match the Odoo service', () => {
    expect(CENTS_PER_UNIT).toBe(100);
    expect(HTTPS_PORT).toBe(50301);
    expect(HTTP_PORT).toBe(80);
    expect(POST_REQUESTS).toEqual({
      login: '/api/user/Login',
      renewToken: '/api/user/RenewToken',
      startPayment: '/api/transaction/StartPayment',
      cancelPayment: '/api/transaction/CancelPayment',
      activeTransaction: '/api/device/ActiveTransaction',
      lastTransaction: '/api/device/LastTransaction',
      startWithdrawal: '/api/transaction/StartWithdrawal',
    });
  });
});

describe('cashmaticMachineSelection/_load_pos_data_fields (pos_payment_method.py)', () => {
  test('appends the cashmatic provider to the inherited selection', () => {
    expect(cashmaticMachineSelection([['none', 'None']])).toEqual([
      ['none', 'None'],
      ['cashmatic', 'Cashmatic'],
    ]);
    expect(cashmaticMachineSelection([])).toEqual([[CASHMATIC_PAYMENT_PROVIDER, 'Cashmatic']]);
  });

  test('appends the four connection fields to the inherited POS data fields', () => {
    expect(cashmaticPosDataFields(['name'])).toEqual([
      'name',
      'cashmatic_ip',
      'cashmatic_username',
      'cashmatic_password',
      'cashmatic_use_lna',
    ]);
    expect(CASHMATIC_POS_DATA_FIELDS).toEqual([
      'cashmatic_ip',
      'cashmatic_username',
      'cashmatic_password',
      'cashmatic_use_lna',
    ]);
  });
});

describe('buildCashmaticUrl (cashmatic_service.js _sendRequest)', () => {
  test('uses the browser protocol and HTTPS port by default', () => {
    expect(
      buildCashmaticUrl({
        ip: '10.0.0.5',
        operation: POST_REQUESTS.login,
        forceHttp: false,
        locationProtocol: 'https:',
      }),
    ).toBe('https://10.0.0.5:50301/api/user/Login');
  });

  test('forceHttp switches to plain HTTP on port 80', () => {
    expect(
      buildCashmaticUrl({
        ip: 'mock-ip',
        operation: POST_REQUESTS.startPayment,
        forceHttp: true,
        locationProtocol: 'https:',
      }),
    ).toBe('http://mock-ip:80/api/transaction/StartPayment');
  });
});

describe('amount conversion (payment_cashmatic.js)', () => {
  test('toCashmaticCents rounds the POS amount to device cents', () => {
    expect(toCashmaticCents(5.1)).toBe(510);
    expect(toCashmaticCents(1.01)).toBe(101);
    expect(toCashmaticCents(-2.3)).toBe(-230);
  });

  test('fromCashmaticCents divides by 100 and applies the caller rounding', () => {
    expect(fromCashmaticCents(510)).toBe(5.1);
    expect(fromCashmaticCents(333, (amount) => Math.round(amount * 100) / 100)).toBe(3.33);
  });
});

describe('payment kind and operation (payment_cashmatic.js sendPaymentRequest)', () => {
  test('a negative amount is a withdrawal with an absolute amount', () => {
    expect(cashmaticPaymentKind(-510)).toBe('withdrawal');
    expect(cashmaticRequestAmount(-510)).toBe(510);
    expect(cashmaticPaymentOperation(-510)).toBe(POST_REQUESTS.startWithdrawal);
  });

  test('a non-negative amount is a payment sent as-is', () => {
    expect(cashmaticPaymentKind(510)).toBe('payment');
    expect(cashmaticPaymentKind(0)).toBe('payment');
    expect(cashmaticRequestAmount(510)).toBe(510);
    expect(cashmaticPaymentOperation(510)).toBe(POST_REQUESTS.startPayment);
  });
});

describe('decideCashmaticPoll (cashmatic_service.js _cashmaticStatus)', () => {
  test('a non-idle active transaction keeps polling and exposes inserted/dispensed', () => {
    expect(decideCashmaticPoll({ operation: 'payment', inserted: 200, dispensed: 0 })).toEqual({
      action: 'poll',
      inserted: 200,
      dispensed: 0,
    });
    expect(CASHMATIC_POLL_DELAY_MS).toBe(200);
  });

  test('an idle active transaction reads the last transaction for notDispensed', () => {
    expect(decideCashmaticPoll({ operation: 'idle', inserted: 500, dispensed: 500 })).toEqual({
      action: 'read_last',
    });
  });
});

describe('transport and auth errors (cashmatic_service.js)', () => {
  test('timeout/abort maps to the unreachable device message', () => {
    expect(isCashmaticTimeoutErrorName('TimeoutError')).toBe(true);
    expect(isCashmaticTimeoutErrorName('AbortError')).toBe(true);
    expect(isCashmaticTimeoutErrorName('TypeError')).toBe(false);
    expect(cashmaticErrorMessageForTransport('TimeoutError')).toBe(
      CASHMATIC_DEVICE_UNREACHABLE_MESSAGE,
    );
    expect(cashmaticErrorMessageForTransport('AbortError')).toBe('Cashmatic device unreachable');
    expect(cashmaticErrorMessageForTransport('TypeError')).toBeNull();
  });

  test('401/403 trigger a renew/login retry of the status poll', () => {
    expect(isCashmaticAuthFailureStatus(401)).toBe(true);
    expect(isCashmaticAuthFailureStatus(403)).toBe(true);
    expect(isCashmaticAuthFailureStatus(500)).toBe(false);
    expect(isCashmaticAuthFailureStatus(200)).toBe(false);
  });

  test('non-ok HTTP response becomes a named error carrying the status', () => {
    const error = cashmaticHttpError('Unauthorized', 401);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('CashmaticError');
    expect(error.message).toBe('Unauthorized');
    expect(error.status).toBe(401);
  });

  test('a non-zero device code surfaces the device message', () => {
    expect(cashmaticResponseErrorMessage({ code: 0, message: 'No error' })).toBeNull();
    expect(cashmaticResponseErrorMessage({ code: 12, message: 'Busy' })).toBe('Busy');
  });
});

describe('renewOrLogin token decision (cashmatic_service.js)', () => {
  test('a response with a token is usable, missing token forces login fallback', () => {
    expect(cashmaticTokenFromResponse({ token: 'cashmaticToken' })).toBe('cashmaticToken');
    expect(cashmaticTokenFromResponse({ token: '' })).toBeNull();
    expect(cashmaticTokenFromResponse({})).toBeNull();
    expect(cashmaticTokenFromResponse(null)).toBeNull();
    expect(cashmaticTokenFromResponse(undefined)).toBeNull();
  });
});

describe('actionable payment line (payment_cashmatic.js)', () => {
  test('only the current method waiting/waitingCancel line is actionable', () => {
    const method = { id: 7 };
    const other = { id: 8 };
    expect(CASHMATIC_ACTIONABLE_PAYMENT_STATUSES).toEqual(['waiting', 'waitingCancel']);
    expect(
      isActionableCashmaticPaymentLine(
        { paymentMethodId: method, paymentStatus: 'waiting' },
        method,
      ),
    ).toBe(true);
    expect(
      isActionableCashmaticPaymentLine(
        { paymentMethodId: method, paymentStatus: 'waitingCancel' },
        method,
      ),
    ).toBe(true);
    expect(
      isActionableCashmaticPaymentLine({ paymentMethodId: method, paymentStatus: 'done' }, method),
    ).toBe(false);
    expect(
      isActionableCashmaticPaymentLine(
        { paymentMethodId: other, paymentStatus: 'waiting' },
        method,
      ),
    ).toBe(false);
  });

  test('findActionableCashmaticPaymentLine returns the first matching line', () => {
    const method = { id: 1 };
    const lines = [
      { id: 'a', paymentMethodId: method, paymentStatus: 'done' },
      { id: 'b', paymentMethodId: { id: 2 }, paymentStatus: 'waiting' },
      { id: 'c', paymentMethodId: method, paymentStatus: 'waitingCancel' },
      { id: 'd', paymentMethodId: method, paymentStatus: 'waiting' },
    ];
    expect(findActionableCashmaticPaymentLine(lines, method)?.id).toBe('c');
    expect(findActionableCashmaticPaymentLine([], method)).toBeNull();
  });
});

describe('not dispensed reporting (payment_cashmatic.js)', () => {
  test('a positive notDispensed amount is reported', () => {
    expect(shouldReportNotDispensed(0)).toBe(false);
    expect(shouldReportNotDispensed(-1)).toBe(false);
    expect(shouldReportNotDispensed(100)).toBe(true);
  });

  test('error messages keep the Odoo wording shape', () => {
    expect(cashmaticPaymentFailedMessage('boom')).toBe('Cashmatic payment failed: boom');
    expect(cashmaticCancellationFailedMessage('boom')).toBe('Cashmatic cancellation failed: boom');
    expect(cashmaticDispenseErrorMessage('$1.00')).toBe(
      'The cash machine could not dispense $1.00. Please give the remaining amount to the customer manually.',
    );
    expect(CASHMATIC_ERROR_TITLE).toBe('Cash Machine Error');
  });
});

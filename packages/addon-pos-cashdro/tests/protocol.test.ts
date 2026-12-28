// Odoo 20 source: odoo-old/addons/pos_cashdro/static/src/cashdro_service.js,
// odoo-old/addons/pos_cashdro/static/src/app/payment_cashdro.js,
// odoo-old/addons/pos_cashdro/models/pos_payment_method.py
import { describe, expect, test } from 'bun:test';

import {
  buildAcknowledgeOperationParams,
  buildAskOperationParams,
  buildCancelOperationParams,
  buildCashdroDiagnosticsUrl,
  buildCashdroLogFilename,
  buildCashdroRequestUrl,
  buildStartOperationParams,
  CANCEL_TRANSACTION_TYPE,
  CASHDRO_NETWORK_ERROR_MESSAGE,
  CASHDRO_NEUTRALIZE_SQL,
  CASHDRO_PAYMENT_METHOD_FIELDS,
  CASHDRO_POLL_DELAY_MS,
  CASHDRO_PROVIDER,
  CASHDRO_REQUEST_TIMEOUT_MS,
  CASHDRO_URL,
  cashdroAmountToPosAmount,
  extractAmountInserted,
  extractExecutingOperationId,
  getCashMachineSelection,
  getCashdroOperationType,
  getLoadedPosDataFields,
  isActiveCashdroPaymentStatus,
  isOperationFinished,
  OPERATION_STATE,
  parseCashdroResponse,
  PAYMENT_TRANSACTION_TYPE,
  posAmountToCashdroCents,
  REFUND_TRANSACTION_TYPE,
  resolveCashdroCompletion,
  selectCashdroProtocol,
  SUCCESS_RESULT_CODE,
} from '../index';

describe('cashdro protocol (cashdro_service.js)', () => {
  test('exposes the pinned Cashdro contract constants', () => {
    expect(CASHDRO_URL).toBe('/Cashdro3WS/index3.php');
    expect(OPERATION_STATE).toEqual({ INIT: 'I', QUEUED: 'Q', EXECUTING: 'E', FINISHED: 'F' });
    expect(SUCCESS_RESULT_CODE).toBe(1);
    expect(PAYMENT_TRANSACTION_TYPE).toBe(4);
    expect(REFUND_TRANSACTION_TYPE).toBe(3);
    expect(CANCEL_TRANSACTION_TYPE).toBe(3);
    expect(CASHDRO_PROVIDER).toBe('cashdro');
    expect(CASHDRO_POLL_DELAY_MS).toBe(3000);
    expect(CASHDRO_REQUEST_TIMEOUT_MS).toBe(10000);
    expect(CASHDRO_NETWORK_ERROR_MESSAGE).toContain('check your IP and/or LNA settings');
  });

  test('selects protocol from forceHttp', () => {
    expect(selectCashdroProtocol(false, 'https:')).toBe('https:');
    expect(selectCashdroProtocol(true, 'https:')).toBe('http:');
  });

  test('builds a request URL with credentials and operation params', () => {
    const url = buildCashdroRequestUrl({
      ip: 'mock-ip',
      username: 'mockUser',
      password: 'mockPassword',
      operation: 'startOperation',
      params: { type: 4, parameters: '{"amount":"123"}' },
      forceHttp: false,
      locationProtocol: 'https:',
    });
    const parsed = new URL(url);
    expect(parsed.origin).toBe('https://mock-ip');
    expect(parsed.pathname).toBe('/Cashdro3WS/index3.php');
    expect(parsed.searchParams.get('operation')).toBe('startOperation');
    expect(parsed.searchParams.get('name')).toBe('mockUser');
    expect(parsed.searchParams.get('password')).toBe('mockPassword');
    expect(parsed.searchParams.get('type')).toBe('4');
    expect(parsed.searchParams.get('parameters')).toBe('{"amount":"123"}');
  });

  test('forces http protocol when requested (LNA/local access)', () => {
    const url = buildCashdroRequestUrl({
      ip: '192.168.1.10',
      username: 'u',
      password: 'p',
      operation: 'askOperationExecuting',
      forceHttp: true,
      locationProtocol: 'https:',
    });
    expect(url.startsWith('http://192.168.1.10/Cashdro3WS/index3.php?')).toBe(true);
  });

  test('builds startOperation params for a payment amount', () => {
    expect(getCashdroOperationType(123)).toBe(4);
    expect(buildStartOperationParams(123)).toEqual({
      type: 4,
      parameters: '{"amount":"123"}',
    });
  });

  test('builds startOperation params for a refund (negative amount)', () => {
    expect(getCashdroOperationType(-500)).toBe(3);
    expect(buildStartOperationParams(-500)).toEqual({
      type: 3,
      parameters: '{"amount":"500"}',
    });
  });

  test('builds acknowledge, ask and cancel params', () => {
    expect(buildAcknowledgeOperationParams('1234')).toEqual({ operationId: '1234' });
    expect(buildAskOperationParams('1234')).toEqual({ operationId: '1234' });
    expect(buildCancelOperationParams('1234')).toEqual({ operationId: '1234', type: 3 });
  });

  test('parses a successful Cashdro response envelope', () => {
    expect(
      parseCashdroResponse<{ operation: { operationId: string } }>({
        code: 1,
        response: { operation: { operationId: '1234' } },
      }),
    ).toEqual({ operation: { operationId: '1234' } });
  });

  test('throws the Cashdro error message on a non-success code', () => {
    expect(() =>
      parseCashdroResponse({ code: -1, response: { errorMessage: 'Error message' } }),
    ).toThrow('Error message');
  });

  test('throws a generic error when the envelope has no message', () => {
    expect(() => parseCashdroResponse({ code: 0, response: {} })).toThrow('Cashdro request failed');
  });

  test('extracts the currently executing operation id', () => {
    expect(extractExecutingOperationId({ operation: { OperationId: '99' } })).toBe('99');
    expect(extractExecutingOperationId({ operation: { OperationId: 99 } })).toBe('99');
    expect(extractExecutingOperationId({ operation: { OperationId: 0 } })).toBeNull();
    expect(extractExecutingOperationId({ operation: { OperationId: '0' } })).toBeNull();
    expect(extractExecutingOperationId({ operation: null })).toBeNull();
    expect(extractExecutingOperationId({})).toBeNull();
  });

  test('extracts inserted amount from askOperation response', () => {
    expect(extractAmountInserted({ operation: { totalin: '123' } })).toBe(123);
    expect(extractAmountInserted({ operation: { totalin: 0 } })).toBe(0);
    expect(extractAmountInserted({ operation: {} })).toBe(0);
    expect(extractAmountInserted(null)).toBe(0);
  });

  test('detects finished operation state', () => {
    expect(isOperationFinished(OPERATION_STATE.FINISHED)).toBe(true);
    expect(isOperationFinished('F')).toBe(true);
    expect(isOperationFinished('E')).toBe(false);
    expect(isOperationFinished(undefined)).toBe(false);
  });
});

describe('cashdro amount and completion decisions (payment_cashdro.js)', () => {
  const round2 = (amount: number) => Math.round(amount * 100) / 100;

  test('converts POS amount to Cashdro cents with Math.round', () => {
    expect(posAmountToCashdroCents(1.23, 2)).toBe(123);
    expect(posAmountToCashdroCents(-1.23, 2)).toBe(-123);
    expect(posAmountToCashdroCents(1.999, 2)).toBe(200);
    // Float edge: 1.005 * 100 is 100.4999... in IEEE-754, so Math.round gives 100 (matches JS/Odoo).
    expect(posAmountToCashdroCents(1.005, 2)).toBe(100);
  });

  test('converts Cashdro cents to a rounded POS amount', () => {
    expect(cashdroAmountToPosAmount('123', 2, round2)).toBe(1.23);
    expect(cashdroAmountToPosAmount(50, 2, round2)).toBe(0.5);
  });

  test('resolves a paid completion with net amount and transaction id', () => {
    expect(
      resolveCashdroCompletion({
        operation: { operationid: 'op-1', state: 'F', totalin: '1000', totalout: '0' },
        decimalPlaces: 2,
        round: round2,
      }),
    ).toEqual({ status: 'paid', netAmount: 10, transactionId: 'op-1' });
  });

  test('resolves a completion with change as the net inserted amount', () => {
    expect(
      resolveCashdroCompletion({
        operation: { operationid: 'op-2', state: 'F', totalin: '2000', totalout: '500' },
        decimalPlaces: 2,
        round: round2,
      }),
    ).toEqual({ status: 'paid', netAmount: 15, transactionId: 'op-2' });
  });

  test('resolves a zero net amount as cancelled', () => {
    expect(
      resolveCashdroCompletion({
        operation: { operationid: 'op-3', state: 'F', totalin: '0', totalout: '0' },
        decimalPlaces: 2,
        round: round2,
      }),
    ).toEqual({ status: 'cancelled', netAmount: 0 });
  });

  test('detects active Cashdro payment line statuses', () => {
    expect(isActiveCashdroPaymentStatus('waiting')).toBe(true);
    expect(isActiveCashdroPaymentStatus('waitingCancel')).toBe(true);
    expect(isActiveCashdroPaymentStatus('done')).toBe(false);
    expect(isActiveCashdroPaymentStatus(null)).toBe(false);
  });

  test('builds diagnostics URL and log filename', () => {
    expect(
      buildCashdroDiagnosticsUrl({ ip: '10.0.0.5', useLna: false, locationProtocol: 'https:' }),
    ).toBe('https://10.0.0.5/Cashdro3Web/#/diagnosis/false');
    expect(
      buildCashdroDiagnosticsUrl({ ip: '10.0.0.5', useLna: true, locationProtocol: 'https:' }),
    ).toBe('http://10.0.0.5/Cashdro3Web/#/diagnosis/false');
    expect(buildCashdroLogFilename('2026-03-01-12-00-00')).toBe(
      'cashdro_logs_2026-03-01-12-00-00.txt',
    );
  });
});

describe('pos.payment.method extension (pos_payment_method.py)', () => {
  test('appends cashdro to cash machine selection', () => {
    expect(getCashMachineSelection([['glory', 'Glory']])).toEqual([
      ['glory', 'Glory'],
      ['cashdro', 'Cashdro'],
    ]);
    expect(getCashMachineSelection([])).toEqual([['cashdro', 'Cashdro']]);
  });

  test('adds cashdro fields to loaded POS data fields', () => {
    expect(CASHDRO_PAYMENT_METHOD_FIELDS).toEqual([
      'cashdro_ip',
      'cashdro_username',
      'cashdro_password',
      'cashdro_use_lna',
    ]);
    expect(getLoadedPosDataFields(['name', 'type'])).toEqual([
      'name',
      'type',
      'cashdro_ip',
      'cashdro_username',
      'cashdro_password',
      'cashdro_use_lna',
    ]);
  });

  test('keeps the neutralize SQL target', () => {
    expect(CASHDRO_NEUTRALIZE_SQL).toBe(
      "UPDATE pos_payment_method\n   SET cashdro_ip = '0.0.0.0';",
    );
  });
});

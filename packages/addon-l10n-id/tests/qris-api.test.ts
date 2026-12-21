import { describe, expect, test } from 'bun:test';

import {
  formatOdooDatetime,
  idQrisCheckStatusParams,
  idQrisCreateInvoiceOutcome,
  idQrisCreateInvoiceParams,
  idQrisRequestDateToUtc,
  idQrisRequestUrl,
  IdLocalizationError,
  QRIS_API_BASE_URL,
  QRIS_JAKARTA_UTC_OFFSET_HOURS,
  QRIS_TIMEOUT_SECONDS,
} from '@odoo/addon-l10n-id';

// Values from l10n_id/tests/test_qris.py setUpClass.
const successQrisGet = {
  status: 'success',
  data: {
    qris_content: 'Test Content',
    qris_request_date: '2024-02-27 11:13:42',
    qris_invoiceid: '413255111',
    qris_nmid: 'ID1020021181745',
  },
};

describe('l10n_id QRIS HTTP contract', () => {
  test('keeps the API constants', () => {
    expect(QRIS_API_BASE_URL).toBe('https://qris.online/restapi/qris/');
    expect(QRIS_TIMEOUT_SECONDS).toBe(35);
    expect(QRIS_JAKARTA_UTC_OFFSET_HOURS).toBe(7);
  });

  test("joins endpoints with Odoo's strict urljoin", () => {
    expect(idQrisRequestUrl('show_qris.php')).toBe(
      'https://qris.online/restapi/qris/show_qris.php',
    );
    expect(idQrisRequestUrl('checkpaid_qris.php')).toBe(
      'https://qris.online/restapi/qris/checkpaid_qris.php',
    );
    // A leading slash does not escape the base path (unlike RFC 3986).
    expect(idQrisRequestUrl('/show_qris.php')).toBe(
      'https://qris.online/restapi/qris/show_qris.php',
    );
    expect(idQrisRequestUrl('?lang=fr')).toBe('https://qris.online/restapi/qris/?lang=fr');
    // An absolute extra is accepted only inside the base.
    expect(idQrisRequestUrl('https://qris.online/restapi/qris/other.php')).toBe(
      'https://qris.online/restapi/qris/other.php',
    );
    expect(() => idQrisRequestUrl('../evil.php')).toThrow('Dot segments are not allowed');
    expect(() => idQrisRequestUrl('http://8.8.8.8/foo')).toThrow(
      'Extra URL must use same scheme and host as base, and begin with base path',
    );
  });

  test('builds create-invoice params with int(amount) and communication fallback', () => {
    expect(
      idQrisCreateInvoiceParams({
        apiKey: 'apikey',
        merchantId: 'mid',
        freeCommunication: '',
        structuredCommunication: 'INV/2024/0001',
        amount: 100.9,
      }),
    ).toEqual({
      do: 'create-invoice',
      apikey: 'apikey',
      mID: 'mid',
      cliTrxNumber: 'INV/2024/0001',
      cliTrxAmount: 100,
    });
    expect(
      idQrisCreateInvoiceParams({
        apiKey: 'apikey',
        merchantId: 'mid',
        freeCommunication: 'FREE',
        structuredCommunication: 'INV/1',
        amount: 100,
      }).cliTrxNumber,
    ).toBe('FREE');
  });

  test('builds checkStatus params with the Odoo datetime format', () => {
    expect(
      idQrisCheckStatusParams({
        apiKey: 'apikey',
        merchantId: 'mid',
        invoiceId: '413255111',
        amount: 100,
        creationDatetime: new Date('2024-02-27T04:13:42Z'),
      }),
    ).toEqual({
      do: 'checkStatus',
      apikey: 'apikey',
      mID: 'mid',
      invid: '413255111',
      trxvalue: 100,
      trxdate: '2024-02-27 04:13:42',
    });
    expect(formatOdooDatetime(new Date('2024-02-27T04:13:42Z'))).toBe('2024-02-27 04:13:42');
  });

  test('converts the Jakarta request date to a UTC instant', () => {
    expect(idQrisRequestDateToUtc('2024-02-27 11:13:42').toISOString()).toBe(
      '2024-02-27T04:13:42.000Z',
    );
    expect(idQrisRequestDateToUtc('2024-02-27T11:13:42').toISOString()).toBe(
      '2024-02-27T04:13:42.000Z',
    );
    let caught: unknown;
    try {
      idQrisRequestDateToUtc('27/02/2024');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(IdLocalizationError);
    expect((caught as IdLocalizationError).code).toBe('invalid_qris_date');
  });

  test('maps a successful create-invoice response to transaction values', () => {
    expect(
      idQrisCreateInvoiceOutcome({
        response: successQrisGet,
        amount: 100.9,
        bankId: 5,
        model: 'account.move',
        modelId: '42',
      }),
    ).toEqual({
      kind: 'ok',
      content: 'Test Content',
      transaction: {
        model: 'account.move',
        modelId: '42',
        qrisInvoiceId: '413255111',
        qrisAmount: 100,
        qrisCreationDatetime: new Date('2024-02-27T04:13:42Z'),
        qrisContent: 'Test Content',
        bankId: 5,
      },
    });
  });

  test('records no transaction without a model and model id', () => {
    const outcome = idQrisCreateInvoiceOutcome({
      response: successQrisGet,
      amount: 100,
      bankId: 5,
      model: null,
      modelId: null,
    });
    expect(outcome).toEqual({ kind: 'ok', content: 'Test Content', transaction: null });
  });

  test('returns the error data of a failed response unchanged', () => {
    const failed = { status: 'failed', data: { qris_status: 'unpaid' } };
    expect(
      idQrisCreateInvoiceOutcome({
        response: failed,
        amount: 100,
        bankId: 5,
        model: 'account.move',
        modelId: '42',
      }),
    ).toEqual({ kind: 'failed', errorData: { qris_status: 'unpaid' } });
  });

  test('rejects a success response without a request date', () => {
    let caught: unknown;
    try {
      idQrisCreateInvoiceOutcome({
        response: { status: 'success', data: { qris_content: 'x' } },
        amount: 100,
        bankId: 5,
        model: 'account.move',
        modelId: '42',
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(IdLocalizationError);
    expect((caught as IdLocalizationError).code).toBe('invalid_qris_response');
  });
});

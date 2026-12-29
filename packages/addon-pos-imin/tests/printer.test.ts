import { describe, expect, test } from 'bun:test';

import {
  IMIN_ALLOWED_USE_TYPE,
  IMIN_PRINTER_TYPE,
  IMIN_STATUS_OK,
  PosIminError,
  getIminPrinterError,
  isIminPrinter,
  isIminPrinterStatusOk,
  validateIminPrinterConfig,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_imin/models/pos_printer.py
//   _constrains_imin_printer          :13-18
// Odoo 20 source: odoo-old/addons/pos_imin/static/src/app/utils/imin_printer.js
//   printerStatus / sendPrintingJob   :50-113
//   getResultsError                   :140-177

describe('constants', () => {
  test('printer type and allowed use type match the addon', () => {
    expect(IMIN_PRINTER_TYPE).toBe('imin');
    expect(IMIN_ALLOWED_USE_TYPE).toBe('receipt');
    expect(IMIN_STATUS_OK).toBe(0);
  });
});

describe('isIminPrinter', () => {
  test('matches only the imin printer type', () => {
    expect(isIminPrinter('imin')).toBe(true);
    expect(isIminPrinter('epson_epos')).toBe(false);
    expect(isIminPrinter('')).toBe(false);
  });
});

describe('validateIminPrinterConfig', () => {
  test('accepts an imin receipt printer', () => {
    expect(() =>
      validateIminPrinterConfig({ printerType: 'imin', useType: 'receipt' }),
    ).not.toThrow();
  });

  test('accepts non-imin printers regardless of use type', () => {
    expect(() =>
      validateIminPrinterConfig({ printerType: 'epson_epos', useType: 'preparation' }),
    ).not.toThrow();
    expect(() =>
      validateIminPrinterConfig({ printerType: 'epson_epos', useType: 'receipt' }),
    ).not.toThrow();
  });

  test('rejects an imin printer configured for preparation', () => {
    // _constrains_imin_printer: imin + non-receipt => ValidationError.
    expect(() =>
      validateIminPrinterConfig({ printerType: 'imin', useType: 'preparation' }),
    ).toThrow(PosIminError);
    try {
      validateIminPrinterConfig({ printerType: 'imin', useType: 'preparation' });
    } catch (error) {
      const e = error as PosIminError;
      expect(e.code).toBe('imin-receipt-only');
      expect(e.message).toBe('iMin printers can only be used as Receipt printers.');
    }
  });
});

describe('isIminPrinterStatusOk', () => {
  test('status 0 is ready, any other value is a failure', () => {
    // sendPrintingJob/printerStatus: status.value !== 0 => failure.
    expect(isIminPrinterStatusOk(0)).toBe(true);
    expect(isIminPrinterStatusOk(-1)).toBe(false);
    expect(isIminPrinterStatusOk(1)).toBe(false);
    expect(isIminPrinterStatusOk(3)).toBe(false);
    expect(isIminPrinterStatusOk(7)).toBe(false);
    expect(isIminPrinterStatusOk(8)).toBe(false);
    expect(isIminPrinterStatusOk(99)).toBe(false);
  });
});

describe('getIminPrinterError', () => {
  test('maps -1 and 1 to the not-connected message', () => {
    // getResultsError cases -1 and 1 share the same message.
    for (const errorCode of [-1, 1]) {
      expect(getIminPrinterError({ errorCode })).toEqual({
        successful: false,
        errorCode,
        message: {
          title: 'Printing failed',
          body: 'The printer is not connected or not powered on',
        },
        canRetry: false,
      });
    }
  });

  test('maps known printer status codes', () => {
    expect(getIminPrinterError({ errorCode: 3 }).message.body).toBe('Print head open');
    expect(getIminPrinterError({ errorCode: 7 }).message.body).toBe('No paper feed');
    expect(getIminPrinterError({ errorCode: 8 }).message.body).toBe('Paper running out');
  });

  test('maps 99 and unknown codes to the unknown-error message', () => {
    expect(getIminPrinterError({ errorCode: 99 }).message.body).toBe(
      'An unknown error occurred: 99',
    );
    expect(getIminPrinterError({ errorCode: 42 }).message.body).toBe(
      'An unknown error occurred: 42',
    );
    expect(getIminPrinterError({ errorCode: 'E_TIMEOUT' }).message.body).toBe(
      'An unknown error occurred: E_TIMEOUT',
    );
  });

  test('preserves canRetry and defaults it to false', () => {
    expect(getIminPrinterError({ errorCode: -1, canRetry: true }).canRetry).toBe(true);
    expect(getIminPrinterError({ errorCode: -1, canRetry: false }).canRetry).toBe(false);
    expect(getIminPrinterError({ errorCode: -1 }).canRetry).toBe(false);
  });
});

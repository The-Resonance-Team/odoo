// Pure ports of Odoo 20 pos_imin decisions.
// Sources:
//   odoo-old/addons/pos_imin/models/pos_printer.py
//     _constrains_imin_printer          :13-18
//   odoo-old/addons/pos_imin/static/src/app/utils/imin_printer.js
//     printerStatus / sendPrintingJob   :50-113
//     getResultsError                   :140-177
//   odoo-old/addons/pos_imin/static/src/app/plugins/pos_ticket_printer_plugin.js
//     createPrinterInstance             :10-37

import { PosIminError } from './errors';

export const IMIN_PRINTER_TYPE = 'imin';
export const IMIN_ALLOWED_USE_TYPE = 'receipt';
export const IMIN_STATUS_OK = 0;

export function isIminPrinter(printerType: string): boolean {
  return printerType === IMIN_PRINTER_TYPE;
}

/**
 * _constrains_imin_printer (pos_printer.py:13-18): an iMin printer is only
 * valid as a receipt printer.
 */
export function validateIminPrinterConfig(input: {
  printerType: string;
  useType: string;
}): void {
  if (input.printerType === IMIN_PRINTER_TYPE && input.useType !== IMIN_ALLOWED_USE_TYPE) {
    throw new PosIminError(
      'imin-receipt-only',
      'iMin printers can only be used as Receipt printers.',
    );
  }
}

/**
 * sendPrintingJob / printerStatus (imin_printer.js:75-82): status value 0
 * means the printer is ready; any other value (including -1 when not
 * connected) is a failure.
 */
export function isIminPrinterStatusOk(statusValue: number): boolean {
  return statusValue === IMIN_STATUS_OK;
}

export interface IminPrinterErrorResult {
  readonly successful: false;
  readonly errorCode: number | string;
  readonly message: {
    readonly title: string;
    readonly body: string;
  };
  readonly canRetry: boolean;
}

/**
 * getResultsError (imin_printer.js:140-177): map an iMin SDK status/error code
 * to the user-facing error structure. The message bodies are the English
 * source strings passed to _t() in Odoo.
 */
export function getIminPrinterError(input: {
  errorCode: number | string;
  canRetry?: boolean;
}): IminPrinterErrorResult {
  const errorCode = input.errorCode;
  let body: string;
  switch (errorCode) {
    case -1:
    case 1:
      body = 'The printer is not connected or not powered on';
      break;
    case 3:
      body = 'Print head open';
      break;
    case 7:
      body = 'No paper feed';
      break;
    case 8:
      body = 'Paper running out';
      break;
    case 99:
    default:
      body = `An unknown error occurred: ${String(errorCode)}`;
      break;
  }
  return {
    successful: false,
    errorCode,
    message: {
      title: 'Printing failed',
      body,
    },
    canRetry: input.canRetry || false,
  };
}

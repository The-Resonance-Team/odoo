// Public entry point: pure ports of Odoo 20 pos_imin behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: the iMin printer type identity, the receipt-only constraint for an
// iMin-configured pos.printer, the SDK status-ok decision, and the error-code
// to user-facing message mapping. The WebSocket/HTTP IMinPrinter SDK calls,
// canvas receipt rendering, OWL plugin/test-button wiring, views/XML and
// assets are runtime/UI coupled and out of scope; docs/diff/pos_imin.md maps
// every method.

export type { PosIminErrorCode } from './lib/errors';
export { PosIminError } from './lib/errors';

export type { IminPrinterErrorResult } from './lib/printer';
export {
  IMIN_ALLOWED_USE_TYPE,
  IMIN_PRINTER_TYPE,
  IMIN_STATUS_OK,
  getIminPrinterError,
  isIminPrinter,
  isIminPrinterStatusOk,
  validateIminPrinterConfig,
} from './lib/printer';

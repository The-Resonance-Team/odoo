// The errors the pos_imin addon raises, as typed errors.
// Source: odoo-old/addons/pos_imin/models/pos_printer.py
//   _constrains_imin_printer :13-18 (ValidationError)
// The message text is the English source text; callers translate it.

export type PosIminErrorCode = 'imin-receipt-only';

export class PosIminError extends Error {
  readonly code: PosIminErrorCode;

  constructor(code: PosIminErrorCode, message: string) {
    super(message);
    this.name = 'PosIminError';
    this.code = code;
  }
}

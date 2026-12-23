/**
 * Errors for the states Odoo reaches as a crash rather than a user message.
 *
 * unknown_qr_method is the KeyError of `dict(available_qr_methods)[qr_method]`
 * in account/models/res_partner_bank.py:204-205 (Odoo 20 @ 67611077d3ee): the
 * requested method is not provided by any installed addon.
 */
export type PosQrErrorCode = 'unknown_qr_method';

export class PosQrError extends Error {
  readonly code: PosQrErrorCode;

  constructor(code: PosQrErrorCode, message: string) {
    super(message);
    this.name = 'PosQrError';
    this.code = code;
  }
}

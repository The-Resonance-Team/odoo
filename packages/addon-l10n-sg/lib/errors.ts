/**
 * Errors raised by the Singapore localization helpers.
 *
 * The UEN codes mirror the python-stdnum exceptions Odoo's sg_uen_validate
 * lets escape (odoo/tools/partner_identifier_validation.py:57-72):
 * invalid_length, invalid_format, invalid_checksum and invalid_component.
 * unknown_template_default_target is the fail-closed check of the chart
 * template defaults; unsupported_paynow_proxy_type is the KeyError of
 * res_bank.py:43 made explicit.
 */
export type SgErrorCode =
  | 'unknown_template_default_target'
  | 'unsupported_paynow_proxy_type'
  | 'invalid_length'
  | 'invalid_format'
  | 'invalid_checksum'
  | 'invalid_component'
  | 'invalid_identifier';

export class SgError extends Error {
  readonly code: SgErrorCode;

  constructor(code: SgErrorCode, message: string) {
    super(message);
    this.name = 'SgError';
    this.code = code;
  }
}

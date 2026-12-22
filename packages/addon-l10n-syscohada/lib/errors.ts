/**
 * Errors raised by the OHADA localization data layer.
 *
 * unknown_template_default_target is the fail-closed check of the chart
 * template defaults: an xmlid the chart bundle does not contain never becomes
 * a dangling default (the Odoo loader would raise when dereferencing it).
 */
export type SyscohadaDataErrorCode = 'unknown_template_default_target';

export class SyscohadaDataError extends Error {
  readonly code: SyscohadaDataErrorCode;

  constructor(code: SyscohadaDataErrorCode, message: string) {
    super(message);
    this.name = 'SyscohadaDataError';
    this.code = code;
  }
}

/**
 * Errors raised by the Zambia localization data surface.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the ZM bundle does not contain never becomes a
 * dangling default.
 */
export type ZmTemplateErrorCode = 'unknown_template_default_target';

export class ZmTemplateError extends Error {
  readonly code: ZmTemplateErrorCode;

  constructor(code: ZmTemplateErrorCode, message: string) {
    super(message);
    this.name = 'ZmTemplateError';
    this.code = code;
  }
}

/**
 * Errors raised by the Equatorial Guinea localization port.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the GQ bundle does not contain never becomes a
 * dangling default.
 */
export type GqPortErrorCode = 'unknown_template_default_target';

export class GqPortError extends Error {
  readonly code: GqPortErrorCode;

  constructor(code: GqPortErrorCode, message: string) {
    super(message);
    this.name = 'GqPortError';
    this.code = code;
  }
}

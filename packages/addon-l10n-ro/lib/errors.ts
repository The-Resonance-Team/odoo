/**
 * Errors raised by the Romania localization helpers.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the RO bundle does not contain never becomes a
 * dangling default. `invalid_code_digits` guards the account-code padding
 * against a non-positive or non-integer code_digits.
 */
export type RoLoadErrorCode = 'invalid_code_digits' | 'unknown_template_default_target';

export class RoLoadError extends Error {
  readonly code: RoLoadErrorCode;

  constructor(code: RoLoadErrorCode, message: string) {
    super(message);
    this.name = 'RoLoadError';
    this.code = code;
  }
}

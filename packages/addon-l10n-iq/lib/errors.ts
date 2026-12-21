/**
 * Errors raised by the Iraq localization pure helpers.
 *
 * \`unknown_template_default_target\` is the fail-closed refusal when a chart
 * default names an xmlid the bundle does not evidence (template_iq.py:15-40
 * references account and country records by xmlid).
 */
export type IqLocalizationErrorCode = 'unknown_template_default_target' | 'unknown_account';

export class IqLocalizationError extends Error {
  readonly code: IqLocalizationErrorCode;

  constructor(code: IqLocalizationErrorCode, message: string) {
    super(message);
    this.name = 'IqLocalizationError';
    this.code = code;
  }
}

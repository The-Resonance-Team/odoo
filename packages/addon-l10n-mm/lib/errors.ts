/**
 * Errors raised by the Myanmar localization data surface.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the MM bundle does not contain never becomes a
 * dangling default (the same rule as the VN/CN/UK/US loaders).
 */
export type MmLoadErrorCode = 'unknown_template_default_target';

export class MmLoadError extends Error {
  readonly code: MmLoadErrorCode;

  constructor(code: MmLoadErrorCode, message: string) {
    super(message);
    this.name = 'MmLoadError';
    this.code = code;
  }
}

/** Error codes of the pure Oman bundle checks. */
export type OmErrorCode = 'unknown_template_default_target';

/** Raised when a chart-template default names a record the bundle lacks. */
export class OmBundleError extends Error {
  constructor(
    readonly code: OmErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'OmBundleError';
  }
}

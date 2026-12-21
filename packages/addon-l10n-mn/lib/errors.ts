/** Typed errors of the Mongolia localization bundle. */
export type MnBundleErrorCode = 'unknown_template_default_target';

export class MnBundleError extends Error {
  readonly code: MnBundleErrorCode;

  constructor(code: MnBundleErrorCode, message: string) {
    super(message);
    this.name = 'MnBundleError';
    this.code = code;
  }
}

/**
 * Typed failures of the Mauritius pure data modules.
 *
 * The bundle is static source, so these only fire when a caller feeds a
 * reduced bundle to the fail-closed builders (tests, or a future loader).
 */
export type MuDataErrorCode = 'unknown_template_default_target' | 'unknown_report_parent';

export class MuDataError extends Error {
  readonly code: MuDataErrorCode;

  constructor(code: MuDataErrorCode, message: string) {
    super(message);
    this.name = 'MuDataError';
    this.code = code;
  }
}

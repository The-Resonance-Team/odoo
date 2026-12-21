/** Typed failures of the CI localization data surface. */
export type CiDataErrorCode = 'unknown_chart' | 'unknown_template_default_target';

/** A CI bundle or chart-template default is inconsistent with the source data. */
export class CiDataError extends Error {
  readonly code: CiDataErrorCode;

  constructor(code: CiDataErrorCode, message: string) {
    super(message);
    this.name = 'CiDataError';
    this.code = code;
  }
}

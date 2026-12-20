/** Typed failures of the ET localization data surface. */
export type EtDataErrorCode = 'unknown_template_default_target';

/** An ET bundle or chart-template default is inconsistent with the source data. */
export class EtDataError extends Error {
  readonly code: EtDataErrorCode;

  constructor(code: EtDataErrorCode, message: string) {
    super(message);
    this.name = 'EtDataError';
    this.code = code;
  }
}

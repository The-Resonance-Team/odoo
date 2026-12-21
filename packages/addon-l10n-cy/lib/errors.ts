/** The failure modes of the pure Cyprus localization surface. */
export type CyTemplateDefaultErrorCode = 'unknown_template_default_target';

/**
 * Raised when a chart-template default references a record the Cyprus bundle
 * does not define. Failing closed keeps a caller from deploying a dangling
 * xmlid.
 */
export class CyTemplateDefaultError extends Error {
  readonly code: CyTemplateDefaultErrorCode;

  constructor(code: CyTemplateDefaultErrorCode, message: string) {
    super(message);
    this.name = 'CyTemplateDefaultError';
    this.code = code;
  }
}

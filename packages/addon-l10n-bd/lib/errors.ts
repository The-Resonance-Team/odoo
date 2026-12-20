/** Why a Bangladesh chart-template mapping was rejected. */
export type BdTemplateErrorCode = 'unknown_template_default_target';

/**
 * A typed failure of the pure l10n_bd mappings: a default points at a record
 * the bundle does not contain.
 */
export class BdTemplateError extends Error {
  readonly code: BdTemplateErrorCode;

  constructor(code: BdTemplateErrorCode, message: string) {
    super(message);
    this.name = 'BdTemplateError';
    this.code = code;
  }
}

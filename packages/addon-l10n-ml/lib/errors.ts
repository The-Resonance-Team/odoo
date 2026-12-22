/** Error raised when the Mali bundle or its template defaults are inconsistent. */
export class MlBundleError extends Error {
  constructor(
    readonly code: MlBundleErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'MlBundleError';
  }
}

/** Machine-readable reason of a failed bundle check. */
export type MlBundleErrorCode =
  | 'duplicate_xmlid'
  | 'unknown_tax_group'
  | 'unknown_fiscal_position'
  | 'unknown_original_tax'
  | 'empty_tag_name'
  | 'unknown_template_default_target';

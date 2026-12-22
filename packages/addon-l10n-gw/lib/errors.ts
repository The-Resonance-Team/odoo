/** Failures the Guinea-Bissau bundle decides without a database. */
export type GwBundleErrorCode = 'unknown_tax_reference';

/**
 * Raised when a chart-template default names a record the bundle does not
 * contain. Odoo resolves the same reference through env.ref and raises a
 * ValueError when the xmlid is missing (addons/account/models/chart_template.py,
 * _load_data); this port fails closed with a typed error instead.
 */
export class GwBundleError extends Error {
  readonly code: GwBundleErrorCode;

  constructor(code: GwBundleErrorCode, message: string) {
    super(message);
    this.name = 'GwBundleError';
    this.code = code;
  }
}

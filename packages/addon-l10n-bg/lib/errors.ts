/**
 * Errors raised by the Bulgarian localization data surface.
 *
 * There is no loader in this package (ORM loading is out of scope), so the
 * codes name the pure checks that can fail: a chart-template default whose
 * xmlid target is not in the bundle, a report formula the Odoo parser rejects,
 * and a bundle that disagrees with its own references.
 */
export type BgErrorCode =
  | 'unknown_template_default_target'
  | 'invalid_formula'
  | 'inconsistent_bundle';

export class BgError extends Error {
  readonly code: BgErrorCode;

  constructor(code: BgErrorCode, message: string) {
    super(message);
    this.name = 'BgError';
    this.code = code;
  }
}

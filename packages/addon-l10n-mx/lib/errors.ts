// Typed errors of the pure Mexico port. Odoo raises UserError or returns
// silently at these points; the port returns or throws a typed value instead.

export type MxPortErrorCode = 'unknown_template_default_target';

/** A chart-template default points at an xmlid the bundle does not define. */
export class MxPortError extends Error {
  readonly code: MxPortErrorCode;

  constructor(code: MxPortErrorCode, message: string) {
    super(message);
    this.name = 'MxPortError';
    this.code = code;
  }
}

/** Stable failure codes of the pure chart-template mapping. */
export type UaChartErrorCode = 'unknown_template_default_target';

/**
 * The UA chart template references a record the bundle does not contain.
 * The mapping fails closed instead of returning a dangling xmlid.
 */
export class UaChartError extends Error {
  constructor(
    readonly code: UaChartErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'UaChartError';
  }
}

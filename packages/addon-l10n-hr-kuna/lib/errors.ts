/**
 * Errors raised by the Croatia-Kuna localization bundle.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the Kuna bundle does not contain never becomes
 * a dangling default.
 */
export type KunaLoadErrorCode = 'unknown_template_default_target';

export class KunaLoadError extends Error {
  readonly code: KunaLoadErrorCode;

  constructor(code: KunaLoadErrorCode, message: string) {
    super(message);
    this.name = 'KunaLoadError';
    this.code = code;
  }
}

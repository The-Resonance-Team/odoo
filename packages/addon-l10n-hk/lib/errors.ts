/**
 * Typed errors of the Hong Kong pure port.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the HK bundle does not contain never becomes a
 * dangling default.
 * `unsupported_fps_proxy_type` models Python's KeyError when Odoo's FPS type
 * mapping is indexed with a proxy type outside id/mobile/email
 * (l10n_hk/models/res_bank.py:49-54); the invoice flow checks first and raises
 * a user error, so this only happens on a direct payload call.
 */
export type HkPortErrorCode = 'unknown_template_default_target' | 'unsupported_fps_proxy_type';

export class HkPortError extends Error {
  readonly code: HkPortErrorCode;

  constructor(code: HkPortErrorCode, message: string) {
    super(message);
    this.name = 'HkPortError';
    this.code = code;
  }
}

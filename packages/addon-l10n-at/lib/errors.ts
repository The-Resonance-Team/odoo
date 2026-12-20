/**
 * Errors raised by the Austrian localization bundle.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the Austrian bundle does not contain never
 * becomes a dangling default (template_at.py:9-38).
 * `unknown_tag_reference` is the same check for the account-tag plans of
 * account_journal.py:12-22 and template_at.py:40-47.
 */
export type AtLoadErrorCode = 'unknown_template_default_target' | 'unknown_tag_reference';

export class AtLoadError extends Error {
  readonly code: AtLoadErrorCode;

  constructor(code: AtLoadErrorCode, message: string) {
    super(message);
    this.name = 'AtLoadError';
    this.code = code;
  }
}

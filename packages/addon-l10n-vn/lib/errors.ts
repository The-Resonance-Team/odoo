/**
 * Errors raised by the Vietnam localization loader.
 *
 * `unsupported_reload_state` is the explicit refusal for every case the
 * first-load slice does not implement (changed template values under an
 * existing xmlid, wrong-model identifiers, descriptive twins without an
 * identifier). Odoo's reload renames changed taxes, unlinks their xmlids
 * and recreates them (chart_template.py:405-427 rename, :491-495 unlink);
 * this slice never silently adopts or rewrites such rows.
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the VN bundle does not contain never becomes a
 * dangling default.
 */
export type VnLoadErrorCode =
  | 'company_not_found'
  | 'missing_country'
  | 'company_account_missing'
  | 'fiscal_country_mismatch'
  | 'unsupported_reload_state'
  | 'missing_tag_name'
  | 'missing_children_tax_xmlid'
  | 'default_tax_type_mismatch'
  | 'unknown_template_default_target';

export class VnLoadError extends Error {
  readonly code: VnLoadErrorCode;

  constructor(code: VnLoadErrorCode, message: string) {
    super(message);
    this.name = 'VnLoadError';
    this.code = code;
  }
}

export function unsupportedReload(detail: string): VnLoadError {
  return new VnLoadError('unsupported_reload_state', `unsupported_reload_state: ${detail}`);
}

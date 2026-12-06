/**
 * Errors raised by the United Kingdom localization loader.
 *
 * `unsupported_reload_state` is the explicit refusal for every case the
 * first-load slice does not implement (changed template values under an
 * existing xmlid, wrong-model identifiers, descriptive twins without an
 * identifier). Odoo's chart reload renames changed taxes, unlinks their
 * xmlids and recreates them (chart_template.py:405-427 rename, :491-495
 * unlink); this slice never silently adopts or rewrites such rows.
 */
export type UkLoadErrorCode =
  | 'company_not_found'
  | 'missing_country'
  | 'company_account_missing'
  | 'fiscal_country_mismatch'
  | 'unsupported_reload_state'
  | 'missing_tag_name'
  | 'missing_children_tax_xmlid'
  | 'missing_original_tax_xmlid'
  | 'missing_fiscal_position_xmlid'
  | 'missing_country_group_xmlid';

export class UkLoadError extends Error {
  readonly code: UkLoadErrorCode;

  constructor(code: UkLoadErrorCode, message: string) {
    super(message);
    this.name = 'UkLoadError';
    this.code = code;
  }
}

export function unsupportedReload(detail: string): UkLoadError {
  return new UkLoadError('unsupported_reload_state', `unsupported_reload_state: ${detail}`);
}

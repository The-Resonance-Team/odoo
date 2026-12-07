/**
 * Errors raised by the China localization loader.
 *
 * `unsupported_reload_state` is the explicit refusal for every case the
 * first-load slice does not implement (changed template values under an
 * existing xmlid, wrong-model identifiers, descriptive twins without an
 * identifier). Odoo's chart reload renames changed taxes, unlinks their
 * xmlids and recreates them (chart_template.py:405-427 rename, :491-495
 * unlink); this slice never silently adopts or rewrites such rows.
 */
export type CnLoadErrorCode =
  | 'company_not_found'
  | 'missing_country'
  | 'company_account_missing'
  | 'fiscal_country_mismatch'
  | 'unsupported_reload_state'
  | 'missing_tag_name'
  | 'missing_children_tax_xmlid'
  | 'missing_original_tax_xmlid'
  | 'missing_fiscal_position_xmlid';

export class CnLoadError extends Error {
  readonly code: CnLoadErrorCode;

  constructor(code: CnLoadErrorCode, message: string) {
    super(message);
    this.name = 'CnLoadError';
    this.code = code;
  }
}

export function unsupportedReload(detail: string): CnLoadError {
  return new CnLoadError('unsupported_reload_state', `unsupported_reload_state: ${detail}`);
}

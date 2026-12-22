/** Typed failure codes of the Lebanon localization helpers. */
export type LbErrorCode =
  | 'unknown_template_default_target'
  | 'unknown_account_xmlid'
  | 'unknown_account_code'
  | 'unknown_tax_xmlid'
  | 'unknown_tax_group_xmlid'
  | 'unknown_fiscal_position_xmlid'
  | 'account_parent_cycle';

/** A lookup or template default that the shipped bundle cannot satisfy. */
export class LbLocalizationError extends Error {
  readonly code: LbErrorCode;

  constructor(code: LbErrorCode, message: string) {
    super(message);
    this.name = 'LbLocalizationError';
    this.code = code;
  }
}

// Pure port of the SInvoice pre-send validation of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
//   _l10n_vn_edi_check_configuration :177-192
// (Odoo 20 @ 67611077d3ee).
// The recordset and the credential lookup on parent companies stay in the
// caller; this function receives their values.

export interface ConfigurationSymbol {
  /** `sinvoice.symbol.invoice_template_code`; false when unset in Odoo. */
  readonly templateCode: string | null;
}

export interface ConfigurationInput {
  /** `company.display_name`, interpolated in every company message. */
  readonly companyDisplayName: string;
  /** `bool(company._l10n_vn_edi_get_credentials_company())`, parent companies included. */
  readonly hasCredentials: boolean;
  /** `company.has_vat`: vat set and not '/', 'na' or 'NA'. */
  readonly hasVat: boolean;
  /** `picking.l10n_vn_edi_symbol_id`; null for the empty many2one. */
  readonly symbol: ConfigurationSymbol | null;
  /** `company.street`; false when unset. */
  readonly street: string | null;
  /** `bool(company.country_id)`. */
  readonly hasCountry: boolean;
}

/**
 * _l10n_vn_edi_check_configuration (stock_picking.py:177-192): the list of
 * Odoo messages for values that would make SInvoice reject the transfer note.
 * An empty list means the note may be sent. The symbol checks are cumulative
 * in Odoo (a missing symbol skips the template check), and so here.
 */
export function checkConfiguration(input: ConfigurationInput): string[] {
  const errors: string[] = [];
  if (!input.hasCredentials) {
    errors.push(`SInvoice credentials are missing on company ${input.companyDisplayName}.`);
  }
  if (!input.hasVat) {
    errors.push(`VAT number is missing on company ${input.companyDisplayName}.`);
  }
  if (!input.symbol) {
    errors.push(
      'The transfer note symbol must be provided. Set it on the warehouse or in the Inventory settings.',
    );
  } else if (!input.symbol.templateCode) {
    errors.push("The symbol's template code must be provided.");
  }
  if (!input.street || !input.hasCountry) {
    errors.push(`The street and country of company ${input.companyDisplayName} must be provided.`);
  }
  return errors;
}

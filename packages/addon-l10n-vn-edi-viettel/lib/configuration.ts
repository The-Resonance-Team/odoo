// Pure port of the SInvoice pre-send validation of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   AccountMove._l10n_vn_edi_check_invoice_configuration :354-383
// (Odoo 20 @ 67611077d3ee).
// The recordset, the company-currency rate lookup and the VND currency ref
// stay in the caller; this function receives their values.

import { formatPhoneNumber } from './sinvoice-format';

export interface ConfigurationCompany {
  readonly displayName: string;
  readonly username: string | null;
  readonly password: string | null;
  readonly hasVat: boolean;
  readonly phone: string | null;
  readonly street: string | null;
  readonly hasState: boolean;
  readonly hasCountry: boolean;
}

export interface ConfigurationPartner {
  readonly displayName: string;
  readonly phone: string | null;
}

export interface ConfigurationSymbol {
  readonly templateCode: string | null;
}

export interface InvoiceConfigurationInput {
  readonly company: ConfigurationCompany;
  readonly commercialPartner: ConfigurationPartner;
  readonly symbol: ConfigurationSymbol | null;
  readonly moveType: string;
  readonly hasReversedEntry: boolean;
  readonly reversedEntrySent: boolean;
  readonly companyCurrencyName: string;
  /** `base.VND` as seen by the company: null when the ref cannot be resolved. */
  readonly vnd: { readonly active: boolean; readonly rate: number } | null;
}

/**
 * _l10n_vn_edi_check_invoice_configuration (account_move.py:354-383): the
 * list of Odoo messages for the values that would make SInvoice reject the
 * invoice. An empty list means the invoice may be sent. The two phone checks
 * are unreachable in Odoo as well: format_phone_number only leaves digits.
 */
export function checkInvoiceConfiguration(input: InvoiceConfigurationInput): string[] {
  const { company, commercialPartner, symbol } = input;
  const errors: string[] = [];

  if (!company.username || !company.password) {
    errors.push(`SInvoice credentials are missing on company ${company.displayName}.`);
  }
  if (!company.hasVat) {
    errors.push(`VAT number is missing on company ${company.displayName}.`);
  }
  const companyPhone = company.phone ? formatPhoneNumber(company.phone) : null;
  if (companyPhone && !isAsciiDigits(companyPhone)) {
    errors.push(`Phone number for company ${company.displayName} must only contain digits or +.`);
  }
  const partnerPhone = commercialPartner.phone ? formatPhoneNumber(commercialPartner.phone) : null;
  if (partnerPhone && !isAsciiDigits(partnerPhone)) {
    errors.push(
      `Phone number for partner ${commercialPartner.displayName} must only contain digits or +.`,
    );
  }
  if (!symbol) {
    errors.push('The invoice symbol must be provided.');
  } else if (!symbol.templateCode) {
    errors.push("The invoice symbol's template must be provided.");
  }
  if (input.moveType === 'out_refund' && (!input.hasReversedEntry || !input.reversedEntrySent)) {
    errors.push('You can only send a credit note linked to a previously sent invoice.');
  }
  if (!company.street || !company.hasState || !company.hasCountry) {
    errors.push(
      `The street, state and country of company ${company.displayName} must be provided.`,
    );
  }
  if (input.companyCurrencyName !== 'VND') {
    if (!input.vnd || !input.vnd.active || input.vnd.rate === 1) {
      errors.push(
        'Please make sure that the VND currency is enabled, and that the exchange rates are set.',
      );
    }
  }
  return errors;
}

/** `str.isdecimal()` for the formatted phone: ASCII digits only. */
function isAsciiDigits(value: string): boolean {
  return /^[0-9]+$/.test(value);
}

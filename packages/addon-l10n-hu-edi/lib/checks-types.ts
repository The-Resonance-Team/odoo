// Input and output shapes of the pure l10n_hu_edi invoice checks.
// Source: odoo-old/addons/l10n_hu_edi/models/account_move.py:325-462 (Odoo 20).

export type HuCheckRecordModel =
  | 'account.move'
  | 'account.tax'
  | 'res.company'
  | 'res.partner'
  | 'res.partner.bank';

/** The records an Odoo alert action points at. */
export interface HuCheckRecords {
  readonly model: HuCheckRecordModel;
  readonly ids: readonly number[];
}

export interface HuCheckError {
  readonly message: string;
  readonly actionText: string;
  readonly records: HuCheckRecords;
}

export interface HuCheckTax {
  readonly id: number;
  readonly navTaxType?: string | null;
  readonly priceInclude: boolean;
  readonly includeBaseAmount: boolean;
  readonly isBaseAffected: boolean;
}

export interface HuCheckLine {
  readonly id: number;
  readonly displayType: string;
  readonly taxes: readonly HuCheckTax[];
}

export interface HuCheckPartner {
  readonly id: number;
  readonly isCompany: boolean;
  readonly vat?: string | null;
  readonly groupVat?: string | null;
  readonly countryCode?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly street?: string | null;
}

export interface HuCheckCompany {
  readonly id: number;
  readonly vat?: string | null;
  readonly groupVat?: string | null;
  readonly countryCode?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly street?: string | null;
  readonly currencyName?: string | null;
  /** `l10n_hu_edi_server_mode` is set. */
  readonly hasEdiServerMode: boolean;
}

export interface HuCheckBankAccount {
  readonly id: number;
  readonly accountNumber?: string | null;
}

export interface HuCheckChainInvoice {
  readonly id: number;
  readonly ediState?: string | null;
}

export interface HuCheckAdvanceInvoice {
  readonly id: number;
  readonly paymentState?: string | null;
  readonly ediState?: string | null;
}

export interface HuCheckInvoice {
  readonly id: number;
  readonly company: HuCheckCompany;
  /** `partner_id.commercial_partner_id`. */
  readonly partner: HuCheckPartner;
  /** `partner_bank_id`. */
  readonly partnerBank?: HuCheckBankAccount | null;
  readonly invoiceDate?: string | null;
  readonly today: string;
  /** `invoice_line_ids`. */
  readonly lines: readonly HuCheckLine[];
  /** Base invoice chain, the invoice included. */
  readonly chainInvoices: readonly HuCheckChainInvoice[];
  /** Moves of the downpayment lines of the invoice (advance invoices). */
  readonly advanceInvoices: readonly HuCheckAdvanceInvoice[];
}

export type HuCheckKey =
  | 'l10n_hu_edi_company_vat_missing'
  | 'l10n_hu_edi_company_vat_invalid'
  | 'l10n_hu_edi_company_address_missing'
  | 'l10n_hu_edi_company_not_huf'
  | 'l10n_hu_edi_partner_bank_account_invalid'
  | 'l10n_hu_edi_partner_vat_missing'
  | 'l10n_hu_edi_partner_vat_invalid'
  | 'l10n_hu_edi_partner_address_missing'
  | 'l10n_hu_edi_invoice_date_not_today'
  | 'l10n_hu_edi_invoice_chain_not_confirmed'
  | 'l10n_hu_edi_invoice_advance_not_paid'
  | 'l10n_hu_edi_invoice_line_not_one_vat_tax'
  | 'l10n_hu_edi_invoice_line_non_vat_taxes_misconfigured'
  | 'l10n_hu_edi_invoice_line_vat_taxes_misconfigured'
  | 'l10n_hu_edi_company_credentials_missing';

/** Alerts keyed like Odoo's `errors` dict, in Odoo's insertion order. */
export type HuCheckErrors = Partial<Record<HuCheckKey, HuCheckError>>;

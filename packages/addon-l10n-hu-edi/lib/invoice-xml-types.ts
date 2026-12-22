// Plain-data model of the NAV 3.0 invoice payload of Odoo 20 l10n_hu_edi.
// Source: odoo-old/addons/l10n_hu_edi/models/account_move.py:822-1022
// (_l10n_hu_edi_get_invoice_values) and
// odoo-old/addons/l10n_hu_edi/data/template_invoice.xml.
// Odoo reads ORM recordsets; here every value the builder reads is an input.

import type { PartnerVatData } from './vat';

export interface HuXmlCurrency {
  readonly name: string;
  readonly decimalPlaces: number;
  readonly rounding?: number;
}

export interface HuXmlBank {
  readonly accountType?: string | null;
  readonly accountNumber?: string | null;
}

export interface HuXmlParty {
  readonly name: string;
  readonly isCompany?: boolean;
  readonly countryCode?: string | null;
  readonly vat?: string | null;
  readonly groupVat?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly street?: string | null;
  readonly bankAccounts?: readonly HuXmlBank[];
}

export interface HuXmlCompany {
  readonly partner: HuXmlParty;
  readonly currencyName: string;
  readonly currencyIsHuf: boolean;
  readonly taxRegime?: 'ie' | 'ca' | 'sb' | null;
}

export interface HuXmlTax {
  /** Stable tax id, used as the grouping key like Odoo's recordset key. */
  readonly id?: number;
  readonly amount: number;
  readonly taxType?: string | null;
  readonly reason?: string | null;
}

export interface HuXmlTaxLine {
  readonly tax: HuXmlTax;
  readonly amountCurrency: number;
  readonly balance: number;
}

export interface HuXmlAdvancePayment {
  readonly originalInvoice: string;
  readonly paymentDate: string;
  readonly exchangeRate: number;
}

export interface HuXmlLine {
  readonly displayType: 'product' | 'rounding';
  readonly label?: string | null;
  readonly productId?: number | null;
  readonly productType?: string | null;
  readonly productDisplayName?: string;
  readonly productDefaultCode?: string | null;
  readonly productCodeType?: string | null;
  readonly productCode?: string | null;
  readonly uomId?: number | null;
  readonly uomName?: string | null;
  readonly uomEdiCode?: string | null;
  readonly quantity: number;
  readonly priceUnit: number;
  readonly discount: number;
  readonly priceSubtotal: number;
  readonly priceTotal: number;
  /** `account.move.line.amount_currency` (rounding lines). */
  readonly amountCurrency: number;
  /** `account.move.line.balance` (rounding lines). */
  readonly balance: number;
  readonly tax?: HuXmlTax | null;
  readonly isDownpayment?: boolean;
  /** Reconciled advance payment, resolved by the caller (Odoo does it on the ORM). */
  readonly advancePayment?: HuXmlAdvancePayment | null;
}

export interface HuXmlInvoice {
  readonly name: string;
  readonly moveType: string;
  readonly invoiceDate: string;
  readonly deliveryDate?: string | null;
  readonly invoiceDateDue?: string | null;
  readonly chainIndex?: number | null;
  readonly paymentMode?: string | null;
  readonly currency: HuXmlCurrency;
  readonly company: HuXmlCompany;
  /** `partner_id.commercial_partner_id` (customer). */
  readonly partner: HuXmlParty;
  readonly partnerBank?: HuXmlBank | null;
  /** `fiscal_position_id.foreign_vat`. */
  readonly foreignVat?: string | null;
  readonly lines: readonly HuXmlLine[];
  readonly taxLines: readonly HuXmlTaxLine[];
  readonly amountTotalInCurrencySigned: number;
  readonly amountTotalSigned: number;
  readonly isDownpayment?: boolean;
  /** The chain base when the invoice is a modification, else null. */
  readonly baseInvoice?: { readonly name: string } | null;
  /** Invoices earlier in the chain, with their product/rounding line count. */
  readonly previousChainInvoices?: readonly {
    readonly chainIndex?: number | null;
    readonly lineCount: number;
  }[];
  readonly atkTax?: HuXmlTax | null;
  readonly exchangeRate: number;
  readonly hufCurrency: HuXmlCurrency;
  /** `base.europe` country codes, for the EU VAT branch. */
  readonly euCountryCodes?: readonly string[];
}

export interface HuInvoiceLineValues {
  readonly line: HuXmlLine;
  readonly lineNumber: number;
  readonly lineNumberReference: number | false;
  readonly lineExpressionIndicator: boolean;
  readonly lineNatureIndicator: 'PRODUCT' | 'SERVICE' | 'OTHER';
  readonly lineDescription: string;
  readonly advanceIndicator?: true;
  readonly advanceOriginalInvoice?: string;
  readonly advancePaymentDate?: string;
  readonly advanceExchangeRate?: number;
  readonly vatTax?: HuXmlTax | null;
  readonly vatPercentage?: number;
  readonly quantity?: number;
  readonly unitPrice?: number;
  readonly unitPriceHUF?: number;
  readonly discountValue?: number;
  readonly discountRate?: number;
  readonly lineNetAmount?: number;
  readonly lineNetAmountHUF?: number;
  readonly lineVatData?: boolean;
  readonly lineVatAmount?: number;
  readonly lineVatAmountHUF?: number;
  readonly lineGrossAmountNormal?: number;
  readonly lineGrossAmountNormalHUF?: number;
}

export interface HuTaxSummaryValues {
  readonly vatTax?: HuXmlTax | null;
  readonly vatPercentage: number;
  readonly vatRateNetAmount: number;
  readonly vatRateNetAmountHUF: number;
  readonly vatRateVatAmount: number;
  readonly vatRateVatAmountHUF: number;
}

export interface HuInvoiceValues {
  readonly invoice: HuXmlInvoice;
  readonly invoiceIssueDate: string;
  readonly completenessIndicator: false;
  readonly modifyWithoutMaster: false;
  readonly baseInvoice: { readonly name: string } | null;
  readonly supplier: HuXmlParty;
  readonly supplierVatData: PartnerVatData;
  readonly supplierBankAccountNumber?: string;
  readonly individualExemption: boolean;
  readonly customer: HuXmlParty;
  readonly customerVatStatus: 'PRIVATE_PERSON' | 'DOMESTIC' | 'OTHER';
  readonly customerVatData?: PartnerVatData;
  readonly customerBankAccountNumber?: string;
  readonly smallBusinessIndicator: boolean;
  readonly exchangeRate: number;
  readonly cashAccountingIndicator: boolean;
  readonly mergedItemIndicator: false;
  readonly linesValues: readonly HuInvoiceLineValues[];
  readonly taxSummary: readonly HuTaxSummaryValues[];
  readonly invoiceNetAmount: number;
  readonly invoiceNetAmountHUF: number;
  readonly invoiceVatAmount: number;
  readonly invoiceVatAmountHUF: number;
  readonly invoiceGrossAmount: number;
  readonly invoiceGrossAmountHUF: number;
}

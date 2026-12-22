/**
 * Plain-data stand-ins for the Odoo records the l10n_in_edi port reads.
 *
 * Every interface mirrors fields of one Odoo model; the matching Odoo field
 * path is named in the comment. Recordsets, ORM fields and the database stay
 * in the caller (docs/diff/l10n-in-edi.md).
 */

/** `res.country.state` as reached through `state_id`. */
export interface EdiState {
  /** `state_id.id`; Odoo compares recordsets by (model, id). */
  readonly id?: number;
  /** `state_id.name` */
  readonly name?: string | null;
  /** `state_id.l10n_in_tin`, the GST state code such as '24' */
  readonly tin: string | null;
}

/** The `res.partner` fields l10n_in_edi reads. */
export interface EdiPartner {
  readonly id: number;
  /** `name` */
  readonly name: string | null;
  /** `display_name` */
  readonly displayName?: string;
  /** `street` */
  readonly street: string | null;
  /** `street2` */
  readonly street2: string | null;
  /** `city` */
  readonly city: string | null;
  /** `zip` */
  readonly zip: string | null;
  /** `state_id`; null when no state is set */
  readonly state: EdiState | null;
  /** `country_id.code`; null when no country is set */
  readonly countryCode: string | null;
  /** `email` */
  readonly email: string | null;
  /** `phone` */
  readonly phone: string | null;
  /** `vat`, the GSTIN for Indian partners */
  readonly vat: string | null;
  /** `commercial_partner_id.name` */
  readonly commercialPartnerName: string | null;
}

/**
 * One entry of `_prepare_invoice_aggregated_taxes`' tax detail dicts
 * (l10n_in/models/account_invoice.py:504-547).
 */
export interface EdiTaxDetailEntry {
  /** `line_code`: cgst, sgst, igst, cess, cess_non_advol, *_rc, state_cess or other */
  readonly lineCode: string;
  /** `tax_amount` in company currency */
  readonly taxAmount: number;
  /** `tax_amount_currency` in the document currency */
  readonly taxAmountCurrency: number;
  /** `tax.amount` (the rate for percent taxes) */
  readonly taxRate: number;
  /** `tax.l10n_in_reverse_charge` */
  readonly isReverseCharge: boolean;
}

/** A tax detail dict keyed by Odoo's grouping key. */
export type EdiTaxDetailMap = Readonly<Record<string, EdiTaxDetailEntry>>;

/**
 * `_get_l10n_in_tax_details_by_line_code` output: `<code>_rate`,
 * `<code>_amount`, `<code>_amount_currency` per line code, plus
 * `is_reverse_charge` when any grouped tax is reverse-charged.
 */
export interface EdiTaxDetailsByCode {
  readonly [key: string]: number | boolean | undefined;
  readonly is_reverse_charge?: boolean;
}

/** The parts of `_l10n_in_prepare_tax_details()` the e-invoice reads. */
export interface EdiTaxDetails {
  /** `base_amount` */
  readonly baseAmount: number;
  /** `base_amount_currency` */
  readonly baseAmountCurrency: number;
  /** `tax_amount` */
  readonly taxAmount: number;
  /** `tax_amount_currency` */
  readonly taxAmountCurrency: number;
  /** `tax_details`, aggregated over the invoice */
  readonly taxDetails: EdiTaxDetailMap;
  /** `tax_details_per_record`, keyed by the invoice line */
  readonly taxDetailsPerRecord: ReadonlyMap<EdiLine, EdiLineTaxDetails>;
}

/** `tax_details_per_record.get(line, {})` plus its `tax_amount`. */
export interface EdiLineTaxDetails {
  /** `tax_details` of one record */
  readonly taxDetails: EdiTaxDetailMap;
  /** `tax_amount` of one record */
  readonly taxAmount: number;
}

/** The `account.tax` fields the e-invoice tax detail grouping reads. */
export interface EdiTax {
  /** `amount` */
  readonly amount: number;
  /** `l10n_in_reverse_charge` */
  readonly reverseCharge: boolean;
}

/** One `account.move.line` of the invoice, as read by the payload builders. */
export interface EdiLine {
  /** `name` */
  readonly name?: string | null;
  /** `product_id.name` */
  readonly productName?: string | null;
  /** `label`, used as the item description */
  readonly label: string | null;
  /** `quantity` */
  readonly quantity: number;
  /** `discount` (percent) */
  readonly discount: number;
  /** `price_unit` in the document currency */
  readonly priceUnit: number;
  /**
   * `currency_id._convert(price_unit, company_currency_id, company_id, date)`.
   * Only the full-discount/zero-quantity branch reads it; it defaults to
   * `priceUnit` (same currency).
   */
  readonly priceUnitInCompanyCurrency?: number;
  /** `balance` (signed company-currency amount) */
  readonly balance: number;
  /** `price_subtotal` */
  readonly priceSubtotal: number;
  /** `l10n_in_hsn_code` */
  readonly hsnCode: string | null;
  /** `product_uom_id.l10n_in_code` */
  readonly uomCode: string | null;
  /** `tax_ids` */
  readonly taxIds: readonly number[];
  /** `display_type`, e.g. 'product', 'tax' or 'rounding' */
  readonly displayType: string;
}

/** The `account.move` fields used by the payload builder. */
export interface EdiMove {
  /** `name` */
  readonly name: string | null;
  /** `move_type` */
  readonly moveType: string;
  /** `debit_origin_id`; null when unset */
  readonly debitOriginId: number | null;
  /** `invoice_date` (Date) */
  readonly invoiceDate: Date | string | null;
  /** `currency_id.name` */
  readonly currencyName: string;
  /** `company_currency_id != currency_id` */
  readonly currencyDiffers?: boolean;
  /** `l10n_in_gst_treatment` */
  readonly gstTreatment: string | null;
  /** `l10n_in_adjustment_type` */
  readonly adjustmentType: string | null;
  /** `l10n_in_state_id` (place of supply) */
  readonly l10nInState: EdiState | null;
  /** `company_id.state_id` */
  readonly companyState: EdiState | null;
  /** `l10n_in_shipping_bill_number` */
  readonly shippingBillNumber: string | null;
  /** `l10n_in_shipping_bill_date` */
  readonly shippingBillDate: Date | string | null;
  /** `l10n_in_shipping_port_code_id.code` */
  readonly shippingPortCode: string | null;
}

/** `_get_l10n_in_seller_buyer_party()` output (l10n_in/models/account_invoice.py:549-557). */
export interface EdiSellerBuyer {
  readonly sellerDetails: EdiPartner;
  readonly dispatchDetails: EdiPartner;
  readonly buyerDetails: EdiPartner;
  readonly shipToDetails: EdiPartner;
}

/** One partner detail dictionary (`_get_l10n_in_edi_partner_details`). */
export interface EdiAddress {
  [key: string]: string | number | undefined;
  Addr1: string;
  Loc: string;
  Pin: number | '';
  Stcd: string;
  Addr2?: string;
  Em?: string;
  Ph?: string;
  POS?: string;
  LglNm?: string;
  GSTIN?: string;
  Nm?: string;
}

/** One `ItemList` entry (`_get_l10n_in_edi_line_details`). */
export interface EdiItem {
  [key: string]: string | number | undefined;
  SlNo: string;
  IsServc: string;
  HsnCd: string;
  Qty: number;
  Unit: string;
  UnitPrice: number;
  TotAmt: number;
  Discount: number;
  AssAmt: number;
  GstRt: number;
  IgstAmt: number;
  CgstAmt: number;
  SgstAmt: number;
  CesRt: number;
  CesAmt: number;
  CesNonAdvlAmt: number;
  StateCesRt: number;
  StateCesAmt: number;
  StateCesNonAdvlAmt: number;
  OthChrg: number;
  TotItemVal: number;
  PrdDesc?: string;
}

/** The e-invoice JSON payload (`_l10n_in_edi_generate_invoice_json`). */
export interface EdiInvoiceJson {
  Version: string;
  TranDtls: Record<string, string>;
  DocDtls: { Typ: string; No: string | null; Dt: string | null };
  SellerDtls: EdiAddress;
  BuyerDtls: EdiAddress;
  ItemList: EdiItem[];
  ValDtls: Record<string, number>;
  DispDtls?: EdiAddress;
  ShipDtls?: EdiAddress;
  ExpDtls?: Record<string, string>;
}

/** One `error` entry of a government/IAP response. */
export interface EdiApiError {
  readonly code: string | null;
  readonly message: string | null;
}

/** The response shape the e-invoice client handles. */
export interface EdiApiResponse {
  readonly data?: EdiResponseData;
  readonly error?: readonly EdiApiError[];
}

/** `response['data']`: the IRN payload of a successful request. */
export interface EdiResponseData {
  readonly [key: string]: unknown;
  readonly Irn?: string;
  /** JWT signed invoice returned by getirnbydocdetails. */
  readonly SignedInvoice?: string;
}

/** The buyer and value parts of a decoded/generated e-invoice payload. */
export interface EdiIrnPayload {
  readonly BuyerDtls: { readonly Gstin?: string | null; readonly GSTIN?: string | null };
  readonly ValDtls: { readonly TotInvVal?: number };
}

/** `ir.attachment` values the government-document unlink guard reads. */
export interface EdiAttachment {
  /** `res_model` */
  readonly resModel: string | null;
  /** `mimetype` */
  readonly mimetype: string | null;
  /** `res_field` */
  readonly resField: string | null;
}

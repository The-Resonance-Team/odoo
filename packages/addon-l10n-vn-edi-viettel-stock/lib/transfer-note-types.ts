// Plain-value inputs and SInvoice JSON shapes of the transfer-note payload.
// Source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
//   _l10n_vn_edi_generate_transfer_note_json :194-206
//   and the _l10n_vn_edi_add_* methods :208-308
// (Odoo 20 @ 67611077d3ee).
// The recordset, Datetime.now(), uuid.uuid4(), the partner address formatting
// and the ORM stay in the caller.

export interface TransferNoteSymbol {
  /** `sinvoice.symbol.name`; sent as the invoice series. */
  readonly name: string;
  readonly templateCode: string | null;
}

export interface TransferNoteCompany {
  readonly name: string;
  /** `company.vat`; false when unset, kept as false in the JSON. */
  readonly vat: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly stateName: string | null;
  readonly countryCode: string | null;
  /** `company.partner_id._display_address(without_name=True, separator=', ')`. */
  readonly addressLine: string;
  /** `company.currency_id.name`; the payload falls back to VND. */
  readonly currencyName: string | null;
  /** `company.currency_id.rounding`. */
  readonly currencyRounding: number;
}

export interface TransferNotePartner {
  readonly name: string | null;
  /** `partner.commercial_partner_id.name`. */
  readonly commercialPartnerName: string | null;
  /** `partner.commercial_partner_id.vat`. */
  readonly commercialPartnerVat: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly city: string | null;
  readonly stateName: string | null;
  readonly countryCode: string | null;
  /** `partner._display_address(without_name=True, separator=', ')`. */
  readonly addressLine: string;
}

export interface TransferNoteMove {
  /** `move.product_id.default_code`. */
  readonly productCode: string | null;
  readonly productName: string;
  /** `move.product_id.uom_name`. */
  readonly uomName: string | null;
  /** `move.l10n_vn_edi_unit_price` (see computeUnitPrice). */
  readonly unitPrice: number;
  readonly productUomQty: number;
  readonly quantity: number;
}

export interface TransferNoteFieldLine {
  readonly keyTag: string;
  readonly keyLabel: string;
  readonly value: string | null;
  readonly valueType: string;
  readonly isRequired: boolean;
  readonly isSeller: boolean;
}

export interface TransferNoteInput {
  /** `uuid.uuid4()` in Odoo. */
  readonly transactionUuid: string;
  /** `fields.Datetime.now()` stored on the picking in Odoo. */
  readonly issueDate: Date;
  readonly symbol: TransferNoteSymbol;
  readonly company: TransferNoteCompany;
  /** `picking.partner_id`; null for the empty many2one. */
  readonly partner: TransferNotePartner | null;
  /** `picking.state`, which selects demand or quantity for the items. */
  readonly pickingState: string;
  readonly moves: readonly TransferNoteMove[];
  readonly templateFieldLines?: readonly TransferNoteFieldLine[];
}

export interface GeneralInvoiceInfo {
  transactionUuid: string;
  templateCode: string | null;
  invoiceSeries: string;
  invoiceIssuedDate: number;
  currencyCode: string;
  adjustmentType: '1';
  paymentStatus: true;
  cusGetInvoiceRight: true;
}

export interface BuyerDetails {
  buyerName: string;
  buyerLegalName: string;
  buyerTaxCode: string;
  buyerAddressLine: string;
  buyerPhoneNumber: string;
  buyerEmail: string;
  buyerCityName: string;
  buyerCountryCode: string;
}

export interface BuyerNotGetInvoice {
  buyerNotGetInvoice: 1;
}

export type BuyerInformation = BuyerDetails | BuyerNotGetInvoice;

export interface SellerInformation {
  sellerLegalName: string;
  sellerTaxCode: string | false;
  sellerAddressLine: string;
  sellerPhoneNumber: string;
  sellerEmail: string;
  sellerDistrictName: string;
  sellerCountryCode: string;
}

export interface ItemInformation {
  itemCode: string;
  itemName: string;
  unitName: string;
  unitPrice: number;
  quantity: number;
  itemTotalAmountWithoutTax: number;
  taxPercentage: -2;
  taxAmount: 0;
}

export interface TaxBreakdown {
  taxPercentage: -2;
  taxableAmount: number;
  taxAmount: 0;
  taxableAmountPos: true;
  taxAmountPos: true;
}

export interface PaymentInformation {
  paymentMethodName: 'TM/CK';
}

export interface Metadata {
  keyTag: string;
  stringValue: string;
  valueType: string;
  keyLabel: string;
  isRequired: boolean;
  isSeller: boolean;
}

export interface TransferNoteJson {
  generalInvoiceInfo: GeneralInvoiceInfo;
  buyerInfo: BuyerInformation;
  sellerInfo: SellerInformation;
  itemInfo: ItemInformation[];
  taxBreakdowns: TaxBreakdown[];
  payments: PaymentInformation[];
  metadata: Metadata[];
}

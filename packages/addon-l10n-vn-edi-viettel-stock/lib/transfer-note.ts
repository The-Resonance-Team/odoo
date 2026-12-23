// Pure port of the SInvoice transfer-note payload of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
//   _l10n_vn_edi_generate_transfer_note_json :194-206
//   _l10n_vn_edi_add_general_info            :208-219
//   _l10n_vn_edi_add_buyer_info              :221-237
//   _l10n_vn_edi_add_seller_info             :239-252
//   _l10n_vn_edi_add_item_info               :254-272
//   _l10n_vn_edi_add_tax_breakdowns          :274-284
//   _l10n_vn_edi_add_payment_information     :286-293
//   _l10n_vn_edi_add_metadata                :295-308
// (Odoo 20 @ 67611077d3ee).
// The recordset, Datetime.now(), uuid.uuid4(), the partner address formatting
// and the ORM stay in the caller: it passes the issue date, the transaction
// uuid, the address lines and plain field values.

import { roundCurrency } from '@odoo/pkg-currency';

import { formatDate, formatPhoneNumber } from './format';
import type {
  BuyerInformation,
  GeneralInvoiceInfo,
  ItemInformation,
  Metadata,
  PaymentInformation,
  SellerInformation,
  TaxBreakdown,
  TransferNoteCompany,
  TransferNoteFieldLine,
  TransferNoteInput,
  TransferNoteJson,
  TransferNotePartner,
} from './transfer-note-types';

/**
 * _l10n_vn_edi_add_general_info (stock_picking.py:208-219): the header of a
 * transfer note. Odoo always sends adjustmentType '1', marks the payment as
 * done and the buyer as entitled to the invoice, and falls back to VND when
 * the company currency has no name.
 */
function generalInvoiceInfo(input: TransferNoteInput): GeneralInvoiceInfo {
  return {
    transactionUuid: input.transactionUuid,
    templateCode: input.symbol.templateCode,
    invoiceSeries: input.symbol.name,
    invoiceIssuedDate: formatDate(input.issueDate),
    currencyCode: input.company.currencyName || 'VND',
    adjustmentType: '1',
    paymentStatus: true,
    cusGetInvoiceRight: true,
  };
}

/**
 * _l10n_vn_edi_add_buyer_info (stock_picking.py:221-237): without a partner
 * the note is flagged buyerNotGetInvoice; otherwise the buyer block is filled
 * from the partner, its commercial partner (legal name, tax code) and the
 * formatted phone. Odoo sends '' for every unset Char.
 */
function buyerInfo(partner: TransferNotePartner | null): BuyerInformation {
  if (!partner) {
    return { buyerNotGetInvoice: 1 };
  }
  return {
    buyerName: partner.name || '',
    buyerLegalName: partner.commercialPartnerName || '',
    buyerTaxCode: partner.commercialPartnerVat || '',
    buyerAddressLine: partner.addressLine || '',
    buyerPhoneNumber: partner.phone ? formatPhoneNumber(partner.phone) : '',
    buyerEmail: partner.email || '',
    buyerCityName: partner.city || partner.stateName || '',
    buyerCountryCode: partner.countryCode || '',
  };
}

/**
 * _l10n_vn_edi_add_seller_info (stock_picking.py:239-252): the company block.
 * sellerTaxCode is the raw vat value (False in Odoo when unset), while the
 * district and country fall back to ''.
 */
function sellerInfo(company: TransferNoteCompany): SellerInformation {
  return {
    sellerLegalName: company.name,
    sellerTaxCode: company.vat ?? false,
    sellerAddressLine: company.addressLine || '',
    sellerPhoneNumber: company.phone ? formatPhoneNumber(company.phone) : '',
    sellerEmail: company.email || '',
    sellerDistrictName: company.stateName || '',
    sellerCountryCode: company.countryCode || '',
  };
}

/**
 * _l10n_vn_edi_add_item_info (stock_picking.py:254-272): one line per move
 * with a quantity. A draft picking sends the demand, any other state the
 * quantity; zero-quantity moves are skipped. Transfer notes carry no tax:
 * every line is taxPercentage -2 with a zero tax amount, and the line total is
 * rounded at the company currency before the tax breakdown sums it.
 */
function itemInformation(input: TransferNoteInput): ItemInformation[] {
  const items: ItemInformation[] = [];
  for (const move of input.moves) {
    const quantity = input.pickingState === 'draft' ? move.productUomQty : move.quantity;
    if (!quantity) {
      continue;
    }
    items.push({
      itemCode: move.productCode || '',
      itemName: move.productName,
      unitName: move.uomName || 'Unit',
      unitPrice: move.unitPrice,
      quantity,
      itemTotalAmountWithoutTax: roundCurrency(
        move.unitPrice * quantity,
        input.company.currencyRounding,
      ),
      taxPercentage: -2,
      taxAmount: 0,
    });
  }
  return items;
}

/**
 * _l10n_vn_edi_add_tax_breakdowns (stock_picking.py:274-284): exactly one
 * breakdown with taxPercentage -2 (no tax), whose taxable amount is the sum of
 * the item totals and whose amounts are both marked positive.
 */
function taxBreakdowns(items: readonly ItemInformation[]): TaxBreakdown[] {
  const totalAmount = items.reduce((total, item) => total + item.itemTotalAmountWithoutTax, 0);
  return [
    {
      taxPercentage: -2,
      taxableAmount: totalAmount,
      taxAmount: 0,
      taxableAmountPos: true,
      taxAmountPos: true,
    },
  ];
}

/**
 * _l10n_vn_edi_add_payment_information (stock_picking.py:286-293): the payment
 * method is often unknown at issuance; Vietnamese law allows TM/CK (bank
 * transfer / cash) then.
 */
function paymentInformation(): PaymentInformation[] {
  return [{ paymentMethodName: 'TM/CK' }];
}

/**
 * _l10n_vn_edi_add_metadata (stock_picking.py:295-308): the template's custom
 * fields are sent when they have a value or are required. stringValue keeps
 * '' for an empty required field.
 */
function metadata(lines: readonly TransferNoteFieldLine[]): Metadata[] {
  const values: Metadata[] = [];
  for (const line of lines) {
    if (line.value || line.isRequired) {
      values.push({
        keyTag: line.keyTag,
        stringValue: line.value || '',
        valueType: line.valueType,
        keyLabel: line.keyLabel,
        isRequired: line.isRequired,
        isSeller: line.isSeller,
      });
    }
  }
  return values;
}

/**
 * _l10n_vn_edi_generate_transfer_note_json (stock_picking.py:194-206): the
 * complete JSON document sent to SInvoice for an internal transfer note, in
 * Odoo's key order.
 */
export function generateTransferNoteJson(input: TransferNoteInput): TransferNoteJson {
  const items = itemInformation(input);
  return {
    generalInvoiceInfo: generalInvoiceInfo(input),
    buyerInfo: buyerInfo(input.partner),
    sellerInfo: sellerInfo(input.company),
    itemInfo: items,
    taxBreakdowns: taxBreakdowns(items),
    payments: paymentInformation(),
    metadata: metadata(input.templateFieldLines ?? []),
  };
}

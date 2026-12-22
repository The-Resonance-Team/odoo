// Pure port of the SInvoice payload orchestration of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   _l10n_vn_edi_generate_invoice_json :429-442
// (Odoo 20 @ 67611077d3ee).
// Odoo stores Datetime.now() on the invoice as the issue date and builds the
// transaction uuid while composing the general block; the caller does both
// and passes them in.

import {
  generalInvoiceInfo,
  type GeneralInvoiceInfo,
  type GeneralInvoiceInfoInput,
} from './general';
import { itemInformation, type InvoiceLineInput, type ItemInformation } from './items';
import {
  buyerInformation,
  paymentInformation,
  sellerInformation,
  type BuyerInformation,
  type BuyerInformationInput,
  type PaymentInformation,
  type SellerInformation,
  type SellerInformationInput,
} from './parties';
import { taxBreakdowns, type TaxBreakdown, type TaxBreakdownGroup } from './tax-breakdowns';

export interface InvoiceJsonInput {
  readonly general: GeneralInvoiceInfoInput;
  readonly buyer: BuyerInformationInput;
  readonly seller: SellerInformationInput;
  readonly lines: readonly InvoiceLineInput[];
  readonly taxBreakdownGroups: readonly TaxBreakdownGroup[];
}

export interface InvoiceJson {
  generalInvoiceInfo: GeneralInvoiceInfo;
  buyerInfo: BuyerInformation;
  sellerInfo: SellerInformation;
  payments: PaymentInformation[];
  itemInfo: ItemInformation[];
  taxBreakdowns: TaxBreakdown[];
}

/**
 * _l10n_vn_edi_generate_invoice_json (account_move.py:429-442): the complete
 * JSON document sent to the SInvoice create-invoice endpoint, in Odoo's key
 * order. Summaries are left to SInvoice.
 */
export function generateInvoiceJson(input: InvoiceJsonInput): InvoiceJson {
  return {
    generalInvoiceInfo: generalInvoiceInfo(input.general),
    buyerInfo: buyerInformation(input.buyer),
    sellerInfo: sellerInformation(input.seller),
    payments: paymentInformation(),
    itemInfo: itemInformation(input.lines, input.general.moveType),
    taxBreakdowns: taxBreakdowns(input.taxBreakdownGroups, input.general.moveType),
  };
}

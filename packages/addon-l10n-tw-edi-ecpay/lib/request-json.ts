/**
 * The remaining ECPay request documents and the relate-number helper.
 *
 * Each function returns the JSON body Odoo builds; the HTTP call, the record
 * writes and the chatter messages are out of scope.
 */

import { convertUtcTimeToTwTime } from './time';
import { reformatPhoneNumber } from './phone';

/**
 * account_move.py:586: `base64.urlsafe_b64encode(uuid.uuid4().bytes)[:20]`.
 * The uuid bytes are an input; base64url keeps the first 20 characters.
 */
export function ecpayRelateNumber(uuidBytes: Uint8Array): string {
  return Buffer.from(uuidBytes).toString('base64url').slice(0, 20);
}

export interface GenerateCreateBuyerJsonInput {
  readonly merchantId: string;
  readonly commercialPartner: {
    readonly vat?: string | false;
    readonly name: string;
    readonly email?: string | false;
    readonly addressInline?: string | false;
    readonly phone?: string | false;
  };
}

export interface EcpayBuyerJson {
  MerchantID: string;
  Action: 'Add';
  Type: '1';
  Identifier: string | false;
  CompanyName: string;
  TradingSlang: string | false;
  ExchangeMode: '0';
  EmailAddress: string | false;
  Address?: string;
  TelephoneNumber?: string;
}

/**
 * account_move.py:677-698 `_l10n_tw_edi_send_create_buyer`: the B2B buyer
 * document. Address and phone are only present when the commercial partner
 * has them (an empty string is falsy, like Odoo's walrus test).
 */
export function generateCreateBuyerJson(input: GenerateCreateBuyerJsonInput): EcpayBuyerJson {
  const partner = input.commercialPartner;
  const json: EcpayBuyerJson = {
    MerchantID: input.merchantId,
    Action: 'Add',
    Type: '1',
    Identifier: partner.vat ?? false,
    CompanyName: partner.name,
    TradingSlang: partner.vat ?? false,
    ExchangeMode: '0',
    EmailAddress: partner.email ?? false,
  };
  if (partner.addressInline) {
    json.Address = partner.addressInline;
  }
  if (partner.phone) {
    json.TelephoneNumber = reformatPhoneNumber(partner.phone);
  }
  return json;
}

export interface GeneratePrintInvoiceJsonInput {
  readonly merchantId: string;
  readonly ecpayInvoiceId: string | false;
  readonly invoiceCreateDate: Date;
  readonly isB2b: boolean;
  readonly printFormatB2c: string;
  readonly printFormatB2b: string;
}

export interface EcpayPrintInvoiceJson {
  MerchantID: string;
  InvoiceNo: string | false;
  InvoiceDate: string;
  PrintStyle: string;
  IsShowingDetail: '1';
}

/** wizard/l10n_tw_edi_invoice_print.py:37-55 `button_print` request body. */
export function generatePrintInvoiceJson(
  input: GeneratePrintInvoiceJsonInput,
): EcpayPrintInvoiceJson {
  return {
    MerchantID: input.merchantId,
    InvoiceNo: input.ecpayInvoiceId,
    InvoiceDate: convertUtcTimeToTwTime(input.invoiceCreateDate),
    PrintStyle: input.isB2b ? input.printFormatB2b : input.printFormatB2c,
    IsShowingDetail: '1',
  };
}

export interface GenerateQueryInvoiceInfoJsonInput {
  readonly merchantId: string;
  readonly relateNumber: string | false;
  readonly isB2b: boolean;
  readonly ecpayInvoiceId?: string | false;
  readonly invoiceCreateDate?: Date;
}

export interface EcpayQueryInvoiceInfoJson {
  MerchantID: string;
  RelateNumber: string | false;
  InvoiceCategory?: 0;
  InvoiceNumber?: string | false;
  InvoiceDate?: string;
}

/** account_move.py:746-755: the `/GetIssue` lookup body. */
export function generateQueryInvoiceInfoJson(
  input: GenerateQueryInvoiceInfoJsonInput,
): EcpayQueryInvoiceInfoJson {
  const json: EcpayQueryInvoiceInfoJson = {
    MerchantID: input.merchantId,
    RelateNumber: input.relateNumber,
  };
  if (input.isB2b) {
    json.InvoiceCategory = 0;
    json.InvoiceNumber = input.ecpayInvoiceId ?? false;
    json.InvoiceDate = input.invoiceCreateDate
      ? convertUtcTimeToTwTime(input.invoiceCreateDate)
      : undefined;
  }
  return json;
}

export interface GenerateInvalidInvoiceJsonInput {
  readonly merchantId: string;
  readonly isB2b: boolean;
  readonly ecpayInvoiceId: string | false;
  readonly invoiceCreateDate: Date;
  readonly invalidateReason?: string | false;
}

export interface EcpayInvalidInvoiceJson {
  MerchantID: string;
  InvoiceDate: string;
  Reason: string | false;
  InvoiceNumber?: string | false;
  InvoiceNo?: string | false;
}

/** account_move.py:775-786: the `/Invalid` body. */
export function generateInvalidInvoiceJson(
  input: GenerateInvalidInvoiceJsonInput,
): EcpayInvalidInvoiceJson {
  const json: EcpayInvalidInvoiceJson = {
    MerchantID: input.merchantId,
    InvoiceDate: convertUtcTimeToTwTime(input.invoiceCreateDate),
    Reason: input.invalidateReason ?? false,
  };
  if (input.isB2b) {
    json.InvoiceNumber = input.ecpayInvoiceId;
  } else {
    json.InvoiceNo = input.ecpayInvoiceId;
  }
  return json;
}

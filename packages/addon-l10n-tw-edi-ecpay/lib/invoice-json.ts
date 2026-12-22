/**
 * ECPay invoice and allowance payloads.
 *
 * l10n_tw_edi_ecpay/models/account_move.py:582-627
 * `_l10n_tw_edi_generate_invoice_json` and :645-675
 * `_l10n_tw_edi_generate_issue_allowance_json`. The pre-flight checks and the
 * ORM side effects (related-number write, item sequence write) stay with the
 * caller.
 */

import type { EcpayItem, EcpayItemLine, EcpayAllowanceAdjustment } from './item-list';
import { prepareItemList } from './item-list';
import { reformatPhoneNumber } from './phone';
import { determineTaxTypes } from './tax-type';
import { convertUtcTimeToTwTime } from './time';

/** The partner values both payload builders read. */
export interface EcpayPayloadPartner {
  readonly vat?: string | false;
  readonly addressInline: string | false;
  readonly email?: string | false;
  readonly phone?: string | false;
  readonly name: string;
}

export interface GenerateInvoiceJsonInput {
  readonly merchantId: string;
  readonly relateNumber: string;
  readonly invoiceType: string | false;
  readonly invoiceRemark?: string | false;
  readonly partner: EcpayPayloadPartner;
  readonly isB2b: boolean;
  readonly isPrint: boolean;
  readonly loveCode?: string | false;
  readonly carrierType?: string | false;
  readonly carrierNumber?: string | false;
  readonly carrierNumber2?: string | false;
  readonly firstLineHasTax: boolean;
  readonly firstLineTaxPriceInclude: boolean;
  readonly clearanceMark?: string | false;
  readonly zeroTaxRateReason?: string | false;
  readonly currencyRounding: number;
  readonly amountUntaxedSigned: number;
  readonly amountTotalSigned: number;
  readonly lines: readonly EcpayItemLine[];
}

/** The B2C/C2B invoice document; optional keys are absent, Odoo False stays false. */
export interface EcpayInvoiceJson {
  MerchantID: string;
  RelateNumber: string;
  CustomerIdentifier: string | false;
  CustomerAddr: string | false;
  CustomerEmail: string | false;
  CustomerPhone: string;
  InvType: string | false;
  TaxType: string | false;
  InvoiceRemark?: string | false;
  SpecialTaxType?: number | string | false;
  Items?: readonly EcpayItem[];
  Details?: readonly EcpayItem[];
  SalesAmount?: number;
  TotalAmount?: number;
  TaxAmount?: number;
  CustomerName?: string;
  Print?: '0' | '1';
  Donation?: '0' | '1';
  LoveCode?: string | false;
  CarrierType?: string | false;
  CarrierNum?: string | false;
  CarrierNum2?: string | false;
  vat?: '0' | '1';
  ClearanceMark?: string | false;
  ZeroTaxRateReason?: string | false;
}

/**
 * account_move.py:582-627.
 *
 * `relateNumber` replaces Odoo's uuid write (:586); `ecpayRelateNumber`
 * builds it from uuid bytes. The tax type and zero-rate flag are derived from
 * the lines, as Odoo does, not read from the stored fields.
 */
export function generateInvoiceJson(input: GenerateInvoiceJsonInput): EcpayInvoiceJson {
  const determination = determineTaxTypes(input.lines);
  const formattedPhone = input.partner.phone ? reformatPhoneNumber(input.partner.phone) : '';
  const vat = input.firstLineHasTax && input.firstLineTaxPriceInclude ? '1' : '0';

  const json: EcpayInvoiceJson = {
    MerchantID: input.merchantId,
    RelateNumber: input.relateNumber,
    CustomerIdentifier: input.isB2b && input.partner.vat ? input.partner.vat : '',
    CustomerAddr: input.partner.addressInline,
    CustomerEmail: input.partner.email || '',
    CustomerPhone: formattedPhone,
    InvType: input.invoiceType,
    TaxType: determination.taxType,
  };

  if (input.invoiceRemark) {
    json.InvoiceRemark = input.invoiceRemark;
  }
  if (determination.specialTaxType) {
    json.SpecialTaxType = determination.specialTaxType;
  }

  const itemList = prepareItemList({
    isB2b: input.isB2b,
    isAllowance: false,
    lines: input.lines,
    amountUntaxedSigned: input.amountUntaxedSigned,
    amountTotalSigned: input.amountTotalSigned,
    currencyRounding: input.currencyRounding,
  });
  json[itemList.itemsKey] = itemList.items;
  if (itemList.salesAmount !== undefined) {
    json.SalesAmount = itemList.salesAmount;
  }
  if (itemList.taxAmount !== undefined) {
    json.TaxAmount = itemList.taxAmount;
  }

  if (input.isB2b) {
    json.TotalAmount = (json.SalesAmount ?? 0) + (json.TaxAmount ?? 0);
  } else {
    json.CustomerName = input.partner.name;
    json.Print = input.isPrint || input.isB2b ? '1' : '0';
    json.Donation = input.loveCode ? '1' : '0';
    json.LoveCode = input.loveCode || '';
    const carrierType = input.carrierType || '';
    json.CarrierType = carrierType;
    json.CarrierNum = ['2', '3', '4', '5'].includes(carrierType)
      ? (input.carrierNumber ?? false)
      : '';
    json.CarrierNum2 = ['4', '5'].includes(carrierType) ? (input.carrierNumber2 ?? false) : '';
    json.vat = vat;
  }

  if (determination.isZeroTaxRate) {
    json.ClearanceMark = input.clearanceMark ?? false;
    json.ZeroTaxRateReason = input.zeroTaxRateReason ?? false;
  }

  return json;
}

export interface GenerateIssueAllowanceJsonInput {
  readonly merchantId: string;
  readonly isB2b: boolean;
  readonly lines: readonly EcpayItemLine[];
  readonly amountUntaxedSigned: number;
  readonly amountTotalSigned: number;
  readonly currencyRounding: number;
  readonly originalInvoiceNumber?: string | false;
  readonly originalInvoiceDate?: Date;
  readonly allowance?: EcpayAllowanceAdjustment;
  /** `get_base_url()`, B2C online agreement only. */
  readonly baseUrl?: string;
  /** The credit note id in the agreement URL, B2C online agreement only. */
  readonly invoiceId?: number;
  /** `_portal_ensure_token()`, B2C online agreement only. */
  readonly portalToken?: string;
  readonly refundAgreementType?: string | false;
  readonly allowanceNotifyWay?: string | false;
  readonly partnerEmail?: string | false;
  readonly partnerPhone?: string | false;
  readonly ecpayInvoiceId?: string | false;
  readonly invoiceCreateDate?: Date;
}

export interface EcpayAllowanceJson {
  MerchantID: string;
  Items?: readonly EcpayItem[];
  Details?: readonly EcpayItem[];
  TotalAmount?: number;
  AllowanceAmount?: number;
  TaxAmount?: number;
  ReturnURL?: string;
  AllowanceNotify?: 'E' | 'S';
  NotifyMail?: string | false;
  NotifyPhone?: string;
  InvoiceNo?: string | false;
  InvoiceDate?: string;
  CustomerEmail?: string | false;
}

/**
 * account_move.py:645-675. `urlJoin` is Python's urljoin for the absolute
 * portal path Odoo builds; the portal token is an input.
 */
export function generateIssueAllowanceJson(
  input: GenerateIssueAllowanceJsonInput,
): EcpayAllowanceJson {
  const json: EcpayAllowanceJson = { MerchantID: input.merchantId };

  const itemList = prepareItemList({
    isB2b: input.isB2b,
    isAllowance: true,
    lines: input.lines,
    amountUntaxedSigned: input.amountUntaxedSigned,
    amountTotalSigned: input.amountTotalSigned,
    currencyRounding: input.currencyRounding,
    originalInvoiceNumber: input.originalInvoiceNumber,
    originalInvoiceDate: input.originalInvoiceDate,
    allowance: input.allowance,
  });
  json[itemList.itemsKey] = itemList.items;
  if (itemList.totalAmount !== undefined) {
    json.TotalAmount = itemList.totalAmount;
  }
  if (itemList.allowanceAmount !== undefined) {
    json.AllowanceAmount = itemList.allowanceAmount;
  }
  if (itemList.taxAmount !== undefined) {
    json.TaxAmount = itemList.taxAmount;
  }

  if (!input.isB2b) {
    if (input.refundAgreementType === 'online') {
      if (!input.baseUrl || input.invoiceId === undefined || !input.portalToken) {
        throw new Error(
          'generateIssueAllowanceJson: an online agreement needs baseUrl, invoiceId and portalToken',
        );
      }
      json.ReturnURL = new URL(
        `/invoice/ecpay/agreed_invoice_allowance/${input.invoiceId}?access_token=${input.portalToken}`,
        input.baseUrl,
      ).toString();
    }
    if (input.allowanceNotifyWay === 'email' && input.partnerEmail) {
      json.AllowanceNotify = 'E';
      json.NotifyMail = input.partnerEmail;
    } else if (input.allowanceNotifyWay === 'phone' && input.partnerPhone) {
      json.AllowanceNotify = 'S';
      json.NotifyPhone = input.partnerPhone.replaceAll('+', '').replaceAll(' ', '');
    }
    if (!input.ecpayInvoiceId || !input.invoiceCreateDate) {
      throw new Error(
        'generateIssueAllowanceJson: a B2C allowance needs the ECPay invoice number and date',
      );
    }
    json.InvoiceNo = input.ecpayInvoiceId;
    json.InvoiceDate = convertUtcTimeToTwTime(input.invoiceCreateDate);
  } else {
    json.CustomerEmail = input.partnerEmail ?? false;
  }

  return json;
}

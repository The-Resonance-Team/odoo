// Pure port of the SInvoice buyer/seller/payment blocks of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   _l10n_vn_edi_add_buyer_information   :495-519
//   _l10n_vn_edi_add_seller_information  :521-550
//   _l10n_vn_edi_add_payment_information :552-560
// (Odoo 20 @ 67611077d3ee).
// The recordsets, the address formatting and the bank record stay in the
// caller; the address line is passed already formatted.

import { formatPhoneNumber } from '../sinvoice-format';

export interface PartnerBank {
  readonly bankName: string | null;
  readonly accountNumber: string | null;
  /** `proxy_type` selection; only 'merchant_id' adds the merchant fields. */
  readonly proxyType?: string | null;
  readonly proxyValue?: string | null;
}

export interface BuyerInformationInput {
  readonly partnerName: string | null;
  readonly commercialPartnerName: string | null;
  readonly commercialPartnerVat: string | null;
  readonly commercialPartnerPhone: string | null;
  readonly commercialPartnerEmail: string | null;
  /** `partner._display_address(without_name=True, separator=', ')`. */
  readonly addressLine: string;
  readonly city: string | null;
  readonly stateName: string | null;
  readonly countryCode: string | null;
  readonly partnerBank?: PartnerBank | null;
}

export interface BuyerInformation {
  buyerName: string | false;
  buyerLegalName: string | false;
  buyerTaxCode: string;
  buyerAddressLine: string;
  buyerPhoneNumber: string;
  buyerEmail: string;
  buyerCityName: string | false;
  buyerCountryCode: string | false;
  buyerNotGetInvoice: 0;
  buyerBankName?: string | false;
  buyerBankAccount?: string | false;
}

/**
 * _l10n_vn_edi_add_buyer_information (account_move.py:495-519): the buyer is
 * the commercial partner for legal name, tax code, phone and email, while the
 * invoice partner supplies the address and city (falling back to its state).
 */
export function buyerInformation(input: BuyerInformationInput): BuyerInformation {
  const phone = input.commercialPartnerPhone
    ? formatPhoneNumber(input.commercialPartnerPhone)
    : null;
  const information: BuyerInformation = {
    buyerName: input.partnerName ?? false,
    buyerLegalName: input.commercialPartnerName ?? false,
    buyerTaxCode: input.commercialPartnerVat || '',
    buyerAddressLine: input.addressLine,
    buyerPhoneNumber: phone || '',
    buyerEmail: input.commercialPartnerEmail || '',
    buyerCityName: input.city || input.stateName || false,
    buyerCountryCode: input.countryCode ?? false,
    buyerNotGetInvoice: 0,
  };
  if (input.partnerBank) {
    information.buyerBankName = input.partnerBank.bankName ?? false;
    information.buyerBankAccount = input.partnerBank.accountNumber ?? false;
  }
  return information;
}

export interface SellerInformationInput {
  readonly companyName: string;
  readonly companyVat: string | null;
  /** `company.partner_id._display_address(without_name=True, separator=', ')`. */
  readonly addressLine: string;
  readonly companyPhone: string | null;
  readonly companyEmail: string | null;
  readonly stateName: string | null;
  readonly countryCode: string | null;
  readonly website: string | null;
  readonly city?: string | null;
  readonly partnerBank?: PartnerBank | null;
}

export interface SellerInformation {
  sellerLegalName: string;
  sellerTaxCode: string | false;
  sellerAddressLine: string;
  sellerPhoneNumber: string;
  sellerEmail: string;
  sellerDistrictName: string | false;
  sellerCountryCode: string | false;
  sellerWebsite: string | false;
  sellerBankName?: string | false;
  sellerBankAccount?: string | false;
  merchantCode?: string | false;
  merchantName?: string;
  merchantCity?: string | false;
}

/**
 * _l10n_vn_edi_add_seller_information (account_move.py:521-550): the company
 * block, its bank details, and the merchant fields for a merchant_id proxy.
 */
export function sellerInformation(input: SellerInformationInput): SellerInformation {
  const phone = input.companyPhone ? formatPhoneNumber(input.companyPhone) : null;
  const information: SellerInformation = {
    sellerLegalName: input.companyName,
    sellerTaxCode: input.companyVat ?? false,
    sellerAddressLine: input.addressLine,
    sellerPhoneNumber: phone || '',
    sellerEmail: input.companyEmail || '',
    sellerDistrictName: input.stateName ?? false,
    sellerCountryCode: input.countryCode ?? false,
    sellerWebsite: input.website ?? false,
  };
  if (input.partnerBank) {
    information.sellerBankName = input.partnerBank.bankName ?? false;
    information.sellerBankAccount = input.partnerBank.accountNumber ?? false;
    if (input.partnerBank.proxyType === 'merchant_id') {
      information.merchantCode = input.partnerBank.proxyValue ?? false;
      information.merchantName = input.companyName;
      information.merchantCity = input.city ?? false;
    }
  }
  return information;
}

export interface PaymentInformation {
  paymentMethodName: string;
}

/**
 * _l10n_vn_edi_add_payment_information (account_move.py:552-560): the payment
 * method is often unknown at issuance; Vietnamese law allows TM/CK (bank
 * transfer / cash) then.
 */
export function paymentInformation(): PaymentInformation[] {
  return [{ paymentMethodName: 'TM/CK' }];
}

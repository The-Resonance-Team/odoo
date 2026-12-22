// Pure port of the Jordan UBL 2.1 (JoFotara) export values.
// Source: odoo-old/addons/l10n_jo_edi/models/account_edi_xml_ubl_21_jo.py
// (Odoo 20 @ 67611077d3ee) on top of
// odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_20.py.
//
// Node objects use Odoo's tag keys and {_text, ...attrs} leaves so a caller can
// serialize them with its own XML writer; the QWeb templates and the ORM stay
// out. The Jordan module forces document_type 'invoice' for every move, so the
// invoice tags are the only ones used.

import { FloatFmt, type XmlNode } from '@odoo/addon-account-edi-ubl-cii';
import { joInvoiceTypeCode, joInvoiceTypeCodeName } from './codes';
import { JO_MAX_DP } from './precision';
import type { JoTaxGroupingKey } from './types';

/** _add_invoice_config_vals (account_edi_xml_ubl_21_jo.py:29-42): JO only uses invoices, and fixed taxes are taxes. */
export function joInvoiceConfigVals(): {
  readonly documentType: 'invoice';
  readonly fixedTaxesAsAllowanceCharges: false;
} {
  return { documentType: 'invoice', fixedTaxesAsAllowanceCharges: false };
}

/**
 * format_float (account_edi_xml_ubl_21_jo.py:118-120): the precision argument
 * is ignored; every amount is rendered with at least 3 and at most 9 decimals.
 */
export function joFormatFloat(amount: number): string {
  return new FloatFmt(amount, 3, JO_MAX_DP).toString();
}

/**
 * _get_tax_category_code (account_edi_xml_ubl_21_jo.py:122-127): an exempt tax
 * is 'Z', a non-zero amount 'S', else 'O'. The customer and supplier
 * arguments of Odoo's signature are unused.
 */
export function joTaxCategoryCode(
  tax: { readonly amount: number; readonly isExempt: boolean } | null,
): 'Z' | 'S' | 'O' {
  if (tax?.isExempt) {
    return 'Z';
  }
  if (tax?.amount) {
    return 'S';
  }
  return 'O';
}

/** _sanitize_phone (account_edi_xml_ubl_21_jo.py:129-130): digits only, at most 15. */
export function joSanitizePhone(raw: string | null | undefined): string {
  return (raw ?? '').replace(/[^0-9]/g, '').slice(0, 15);
}

/**
 * _get_address_node (account_edi_xml_ubl_21_jo.py:239-252): only the postal
 * zone, the state code and the country code are reported.
 */
export function joAddressNode(partner: {
  readonly zip: string | null;
  readonly stateCode: string | null;
  readonly countryCode: string | null;
}): XmlNode {
  return {
    'cbc:PostalZone': { _text: partner.zip },
    'cbc:CountrySubentityCode': { _text: partner.stateCode },
    'cac:Country': {
      'cbc:IdentificationCode': { _text: partner.countryCode },
    },
  };
}

export type JoPartyRole = 'supplier' | 'customer' | null;

export interface JoPartnerRef {
  readonly vat: string | null;
  readonly countryCode: string | null;
  readonly name: string;
  readonly zip: string | null;
  readonly stateCode: string | null;
}

/**
 * _get_party_node (account_edi_xml_ubl_21_jo.py:215-237): the supplier has no
 * PartyIdentification; a customer's ID is its VAT (or empty) with scheme TN
 * for Jordan and PN otherwise.
 */
export function joPartyNode(partner: JoPartnerRef, role: JoPartyRole = null): XmlNode {
  return {
    'cac:PartyIdentification':
      role === 'supplier'
        ? null
        : {
            'cbc:ID': {
              _text: partner.vat && partner.vat !== '/' ? partner.vat : '',
              schemeID: partner.countryCode === 'JO' ? 'TN' : 'PN',
            },
          },
    'cac:PostalAddress': joAddressNode(partner),
    'cac:PartyTaxScheme': {
      'cbc:CompanyID': { _text: partner.vat },
      'cac:TaxScheme': {
        'cbc:ID': { _text: 'VAT' },
      },
    },
    'cac:PartyLegalEntity': {
      'cbc:RegistrationName': { _text: partner.name },
    },
  };
}

/** _add_invoice_accounting_customer_party_nodes (account_edi_xml_ubl_21_jo.py:177-184): the sanitized customer phone. */
export function joCustomerContactNode(phone: string | null | undefined): XmlNode {
  return {
    'cac:AccountingContact': {
      'cbc:Telephone': { _text: joSanitizePhone(phone) },
    },
  };
}

/** _add_invoice_seller_supplier_party_nodes (account_edi_xml_ubl_21_jo.py:186-197): the income source sequence. */
export function joSellerSupplierPartyNode(sequenceIncomeSource: string | null): XmlNode {
  return {
    'cac:SellerSupplierParty': {
      'cac:Party': {
        'cac:PartyIdentification': {
          'cbc:ID': { _text: sequenceIncomeSource },
        },
      },
    },
  };
}

/**
 * _add_invoice_payment_means_nodes (account_edi_xml_ubl_21_jo.py:202-213):
 * only a refund gets PaymentMeans (code 10, UN/ECE 4461, the reason as
 * InstructionNote); it does not call the base method, so an invoice has none.
 */
export function joPaymentMeansNode(input: {
  readonly moveType: string;
  readonly ref: string | null;
}): XmlNode | null {
  if (input.moveType !== 'out_refund') {
    return null;
  }
  return {
    'cac:PaymentMeans': {
      'cbc:PaymentMeansCode': {
        _text: 10,
        listID: 'UN/ECE 4461',
      },
      'cbc:InstructionNote': {
        _text: (input.ref ?? '').replaceAll('/', '_'),
      },
    },
  };
}

export interface JoReversedEntry {
  readonly name: string | null;
  readonly uuid: string | null;
  readonly amountTotal: number;
}

/**
 * _add_invoice_header_nodes (account_edi_xml_ubl_21_jo.py:136-175): the JO
 * header overrides of the base UBL header, including the ICV reference and the
 * BillingReference of a reversed invoice.
 */
export function joInvoiceHeaderValues(input: {
  readonly invoiceName: string;
  readonly uuid: string | null;
  readonly invoiceId: number;
  readonly moveType: string;
  readonly invoiceType: string | null;
  readonly journalType: string | null;
  readonly taxPayerType: string | null;
  readonly currencyName: string;
  readonly reversedEntry?: JoReversedEntry | null;
}): XmlNode {
  const node: XmlNode = {
    'cbc:UBLVersionID': null,
    'cbc:ProfileID': { _text: 'reporting:1.0' },
    'cbc:ID': { _text: input.invoiceName.replaceAll('/', '_') },
    'cbc:UUID': { _text: input.uuid },
    'cbc:DueDate': null,
    'cbc:InvoiceTypeCode': {
      _text: joInvoiceTypeCode(input.moveType),
      name: joInvoiceTypeCodeName(input),
    },
    'cbc:DocumentCurrencyCode': { _text: input.currencyName },
    'cbc:TaxCurrencyCode': { _text: input.currencyName },
    'cbc:BuyerReference': null,
    'cac:OrderReference': null,
  };
  if (input.reversedEntry) {
    node['cac:BillingReference'] = {
      'cac:InvoiceDocumentReference': {
        'cbc:ID': { _text: (input.reversedEntry.name ?? '').replaceAll('/', '_') },
        'cbc:UUID': { _text: input.reversedEntry.uuid },
        'cbc:DocumentDescription': {
          _text: joFormatFloat(Math.abs(input.reversedEntry.amountTotal)),
        },
      },
    };
  }
  node['cac:AdditionalDocumentReference'] = {
    'cbc:ID': { _text: 'ICV' },
    'cbc:UUID': { _text: input.invoiceId },
  };
  return node;
}

/**
 * _get_tax_category_node (account_edi_xml_ubl_21_jo.py:350-370): the UN/ECE
 * codes, a Percent only for a percent tax and TaxScheme VAT for percent
 * taxes, OTH for the others.
 */
export function joTaxCategoryNode(groupingKey: JoTaxGroupingKey): XmlNode {
  return {
    'cbc:ID': {
      _text: groupingKey.taxCategoryCode,
      schemeID: 'UN/ECE 5305',
      schemeAgencyID: '6',
    },
    'cbc:Percent': groupingKey.amountType === 'percent' ? { _text: groupingKey.amount } : null,
    'cac:TaxScheme': {
      'cbc:ID': {
        _text: groupingKey.amountType === 'percent' ? 'VAT' : 'OTH',
        schemeID: 'UN/ECE 5153',
        schemeAgencyID: '6',
      },
    },
  };
}

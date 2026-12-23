// Pure port of the Jordan POS UBL 2.1 (JoFotara) node builders, part 2:
// parties, payment means, allowance charge, monetary totals and lines.
// Source: odoo-old/addons/l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py (Odoo 20
// @ 67611077d3ee) on top of odoo-old/addons/pos_edi_ubl/models/pos_edi_ubl_21.py.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import type { JoPosPartnerRef } from './types';
import { joPosFormatFloat, joPosSanitizePhone } from './ubl';

export type JoPosPartyRole = 'customer' | 'supplier' | null;

/**
 * _get_party_node (pos_edi_ubl_21_jo.py:218-236): only a customer gets a
 * PartyIdentification, its commercial VAT with scheme TN for a Jordan partner
 * and PN otherwise. Both parties report the commercial VAT, name and address.
 */
export function joPosPartyNode(input: {
  readonly partner: JoPosPartnerRef;
  readonly role?: JoPosPartyRole;
}): XmlNode {
  const partner = input.partner;
  const isCustomer = (input.role ?? null) === 'customer';
  return {
    'cac:PartyIdentification': isCustomer
      ? {
          'cbc:ID': {
            _text: partner.vat,
            schemeID: partner.countryCode === 'JO' ? 'TN' : 'PN',
          },
        }
      : null,
    'cac:PostalAddress': joPosAddressNode(partner),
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

/**
 * _get_address_node (pos_edi_ubl_21_jo.py:238-249): postal zone, state code
 * and country code only. Odoo reads them off possibly empty recordsets, where
 * an unset field is False; here it is null.
 */
export function joPosAddressNode(partner: {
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

/** _add_pos_order_accounting_customer_party_nodes (pos_edi_ubl_21_jo.py:194-200): the sanitized customer phone. */
export function joPosCustomerContactNode(phone: string | null | undefined): XmlNode {
  return {
    'cac:AccountingContact': {
      'cbc:Telephone': { _text: joPosSanitizePhone(phone) },
    },
  };
}

/** _add_pos_order_seller_supplier_party_nodes (pos_edi_ubl_21_jo.py:202-209): the income source sequence. */
export function joPosSellerSupplierPartyNode(sequenceIncomeSource: string | null): XmlNode {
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
 * _add_pos_order_payment_means_nodes (pos_edi_ubl_21_jo.py:211-216): only a
 * refund gets PaymentMeans (code 10, UN/ECE 4461, the return reason as the
 * instruction note, not slash-replaced).
 */
export function joPosPaymentMeansNode(input: {
  readonly isRefund: boolean;
  readonly returnReason: string | null;
}): XmlNode | null {
  if (!input.isRefund) {
    return null;
  }
  return {
    'cac:PaymentMeans': {
      'cbc:PaymentMeansCode': { listID: 'UN/ECE 4461', _text: 10 },
      'cbc:InstructionNote': { _text: input.returnReason },
    },
  };
}

/**
 * _add_pos_order_allowance_charge_nodes (pos_edi_ubl_21_jo.py:251-261): one
 * document-level allowance charge that recaps the line discounts, reason
 * lowercase 'discount'.
 */
export function joPosAllowanceChargeNode(input: {
  readonly discountAmount: number;
  readonly currencyName: string;
}): XmlNode {
  return {
    'cac:AllowanceCharge': {
      'cbc:ChargeIndicator': { _text: 'false' },
      'cbc:AllowanceChargeReason': { _text: 'discount' },
      'cbc:Amount': {
        _text: joPosFormatFloat(input.discountAmount),
        currencyID: input.currencyName,
      },
    },
  };
}

/**
 * _add_pos_order_monetary_total_nodes (pos_edi_ubl_21_jo.py:268-293): the
 * tax-exclusive amount adds the discounts back to the net amount, the
 * allowance total is the discount, and a sales refund prepays 0.
 */
export function joPosMonetaryTotalNode(input: {
  readonly taxExclusiveAmount: number;
  readonly discountAmount: number;
  readonly taxInclusiveAmount: number;
  readonly isRefund: boolean;
  readonly isSales: boolean;
  readonly currencyName: string;
  readonly monetaryTotalTag?: 'cac:LegalMonetaryTotal' | 'cac:RequestedMonetaryTotal';
}): XmlNode {
  const tag = input.monetaryTotalTag ?? 'cac:LegalMonetaryTotal';
  return {
    [tag]: {
      'cbc:TaxExclusiveAmount': {
        _text: joPosFormatFloat(input.taxExclusiveAmount + input.discountAmount),
        currencyID: input.currencyName,
      },
      'cbc:TaxInclusiveAmount': {
        _text: joPosFormatFloat(input.taxInclusiveAmount),
        currencyID: input.currencyName,
      },
      'cbc:AllowanceTotalAmount': {
        _text: joPosFormatFloat(input.discountAmount),
        currencyID: input.currencyName,
      },
      'cbc:PrepaidAmount':
        input.isRefund && input.isSales
          ? {
              _text: joPosFormatFloat(0),
              currencyID: input.currencyName,
            }
          : null,
      'cbc:PayableAmount': {
        _text: joPosFormatFloat(input.taxInclusiveAmount),
        currencyID: input.currencyName,
      },
    },
  };
}

/** _get_pos_order_line_id (pos_edi_ubl_21_jo.py:307-308): the matched EDI id, else the line index. */
export function joPosLineId(ediIds: Readonly<Record<number, number>>, lineIdx: number): number {
  return ediIds[lineIdx] ?? lineIdx;
}

/** _add_pos_order_line_id_nodes (pos_edi_ubl_21_jo.py:310-312). */
export function joPosLineIdNode(
  ediIds: Readonly<Record<number, number>>,
  lineIdx: number,
): XmlNode {
  return { 'cbc:ID': { _text: joPosLineId(ediIds, lineIdx) } };
}

/** _add_pos_order_line_amount_nodes (pos_edi_ubl_21_jo.py:314-317): quantities are in pieces. */
export function joPosLineQuantityUnitCode(): 'PCE' {
  return 'PCE';
}

/** _add_pos_order_line_item_nodes (pos_edi_ubl_21_jo.py:319-323): the product name only. */
export function joPosLineItemNode(productName: string): XmlNode {
  return {
    'cac:Item': {
      'cbc:Name': { _text: productName },
    },
  };
}

/**
 * _add_pos_order_line_price_nodes and _add_pos_order_line_allowance_charge_nodes
 * (pos_edi_ubl_21_jo.py:396-419): the 9-decimal gross unit price, plus the
 * absolute line discount as an AllowanceCharge under the price (reason
 * DISCOUNT, always emitted).
 */
export function joPosLinePriceNode(input: {
  readonly grossPriceUnitCurrency: number;
  readonly discountAmountCurrency: number;
  readonly currencyName: string;
}): XmlNode {
  return {
    'cac:Price': {
      'cbc:PriceAmount': {
        _text: joPosFormatFloat(input.grossPriceUnitCurrency),
        currencyID: input.currencyName,
      },
      'cac:AllowanceCharge': {
        'cbc:ChargeIndicator': { _text: 'false' },
        'cbc:AllowanceChargeReason': { _text: 'DISCOUNT' },
        'cbc:Amount': {
          _text: joPosFormatFloat(Math.abs(input.discountAmountCurrency)),
          currencyID: input.currencyName,
        },
      },
    },
  };
}

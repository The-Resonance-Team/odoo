// Pure port of the Jordan POS UBL 2.1 (JoFotara) export values, part 1:
// formatting, config flags and the document header.
// Source: odoo-old/addons/l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py (Odoo 20
// @ 67611077d3ee) on top of odoo-old/addons/pos_edi_ubl/models/pos_edi_ubl_21.py.
//
// Node objects use Odoo's tag keys and {_text, ...attrs} leaves so a caller can
// serialize them with its own XML writer. The JO override forces
// document_type 'invoice', so the invoice tags are the only ones used.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';
import {
  JO_CURRENCY,
  joFormatFloat,
  joSanitizePhone,
  joTaxCategoryCode,
  type JoCurrency,
} from '@odoo/addon-l10n-jo-edi';

import type { JoPosRefundedOrder } from './types';

/**
 * The HashableNamespace currency of _add_pos_order_config_vals
 * (pos_edi_ubl_21_jo.py:53-61): named JOD, 9 decimals, round and is_zero at 9
 * digits. Hashability is a Python dict-key concern and does not apply here.
 */
export const JO_POS_CURRENCY: JoCurrency = { ...JO_CURRENCY, name: 'JOD' };

/**
 * format_float (pos_edi_ubl_21_jo.py:25-27): the precision argument is
 * ignored; every amount is rendered with at least 3 and at most 9 decimals.
 */
export function joPosFormatFloat(amount: number): string {
  return joFormatFloat(amount);
}

/**
 * _get_tax_category_code (pos_edi_ubl_21_jo.py:29-34): an exempt tax is 'Z',
 * a non-zero amount 'S', else 'O'. The customer and supplier arguments of
 * Odoo's signature are unused.
 */
export function joPosTaxCategoryCode(
  tax: { readonly amount: number; readonly isExempt: boolean } | null,
): 'Z' | 'S' | 'O' {
  return joTaxCategoryCode(tax);
}

/** _sanitize_phone (pos_edi_ubl_21_jo.py:36-37): digits only, at most 15. */
export function joPosSanitizePhone(raw: string | null | undefined): string {
  return joSanitizePhone(raw);
}

export interface JoPosConfigVals {
  readonly documentType: 'invoice';
  readonly fixedTaxesAsAllowanceCharges: false;
  readonly isRefund: boolean;
  readonly isSales: boolean;
  readonly isIncome: boolean;
}

/**
 * _add_pos_order_config_vals (pos_edi_ubl_21_jo.py:44-61): the POS document is
 * always an invoice, fixed taxes stay taxes, and the refund/sales/income flags
 * come from the base document type (read before the overwrite) and the
 * company's taxpayer type.
 */
export function joPosConfigVals(input: {
  /** The base document type, 'credit_note' for a refund. */
  readonly documentType: string | null;
  readonly taxPayerType: string | null;
}): JoPosConfigVals {
  return {
    documentType: 'invoice',
    fixedTaxesAsAllowanceCharges: false,
    isRefund: input.documentType === 'credit_note',
    isSales: input.taxPayerType === 'sales',
    isIncome: input.taxPayerType === 'income',
  };
}

/** _add_pos_order_currency_vals (pos_edi_ubl_21_jo.py:63-65): every amount is reported in JO. */
export function joPosCurrencyName(): 'JO' {
  return 'JO';
}

export interface JoPosHeaderInput {
  readonly orderName: string | null;
  readonly uuid: string | null;
  /** The order datetime; only its date part is reported. */
  readonly dateOrder: string;
  readonly testingMode: boolean;
  readonly isRefund: boolean;
  /** Scope + payment method + taxpayer type (joPosInvoiceTypeCodeName). */
  readonly paymentMethodCode: string;
  readonly note: string | null;
  readonly currencyName: string;
  readonly orderId: number;
  readonly refundedOrder?: JoPosRefundedOrder | null;
}

/**
 * _add_pos_order_header_nodes (pos_edi_ubl_21_jo.py:167-192): the JoFotara
 * header values merged into the base POS header. Testing mode pins the issue
 * date to 2020-01-01; a refund references the refunded order and its absolute
 * total; the ICV reference carries the order id.
 */
export function joPosHeaderValues(input: JoPosHeaderInput): XmlNode {
  const refunded = input.refundedOrder;
  return {
    'cbc:ProfileID': { _text: 'reporting:1.0' },
    'cbc:ID': { _text: (input.orderName ?? '').replaceAll('/', '_') },
    'cbc:UUID': { _text: input.uuid },
    'cbc:IssueDate': {
      _text: input.testingMode ? '2020-01-01' : input.dateOrder.slice(0, 10),
    },
    'cbc:InvoiceTypeCode': {
      _text: input.isRefund ? 381 : 388,
      name: input.paymentMethodCode,
    },
    'cbc:Note': { _text: input.note },
    'cbc:DocumentCurrencyCode': { _text: input.currencyName },
    'cbc:TaxCurrencyCode': { _text: input.currencyName },
    'cac:BillingReference':
      input.isRefund && refunded
        ? {
            'cac:InvoiceDocumentReference': {
              'cbc:ID': { _text: (refunded.name ?? '').replaceAll('/', '_') },
              'cbc:UUID': { _text: refunded.uuid },
              'cbc:DocumentDescription': {
                _text: joPosFormatFloat(Math.abs(refunded.amountTotal)),
              },
            },
          }
        : null,
    'cac:AdditionalDocumentReference': {
      'cbc:ID': { _text: 'ICV' },
      'cbc:UUID': { _text: input.orderId },
    },
  };
}

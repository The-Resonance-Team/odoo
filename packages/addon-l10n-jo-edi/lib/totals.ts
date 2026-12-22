// Pure port of the Jordan document and line totals.
// Source: odoo-old/addons/l10n_jo_edi/models/account_edi_xml_ubl_21_jo.py
// (Odoo 20 @ 67611077d3ee):
//   _add_document_tax_total_nodes         :254-269
//   _add_invoice_monetary_total_nodes     :271-321
//   _get_document_allowance_charge_node   :327-343
//   _add_document_line_tax_total_nodes    :413-455
// on top of account_edi_xml_ubl_20.py:706-785 and the pkg-tax aggregation.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';
import {
  aggregateBaseLineTaxDetails,
  aggregateBaseLines,
  type BaseLineWithDetails,
  type GroupingFunction,
} from '@odoo/pkg-tax';

import { joGrossSubtotalAndDiscount } from './base-lines';
import { joDocumentTaxSubtotalNode, joLineTaxSubtotalNode } from './line-nodes';
import { joFormatFloat } from './ubl';
import type { JoTaxGroupingKey } from './types';

function grossOf(baseLine: BaseLineWithDetails) {
  return joGrossSubtotalAndDiscount({
    priceUnit: baseLine.priceUnit,
    quantity: baseLine.quantity,
    discount: baseLine.discount ?? 0,
    rawTotalExcludedCurrency: baseLine.taxDetails.rawTotalExcludedCurrency,
    totalExcludedCurrency: baseLine.taxDetails.totalExcludedCurrency,
  });
}

export interface JoMonetaryTotals {
  readonly taxExclusiveAmount: number;
  readonly taxInclusiveAmount: number;
  readonly allowanceTotalAmount: number;
  /** 0 for a sales refund, null otherwise (Odoo only sets PrepaidAmount on refunds). */
  readonly prepaidAmount: number | null;
  readonly payableAmount: number;
  readonly monetaryTotalTag: 'cac:LegalMonetaryTotal' | 'cac:RequestedMonetaryTotal';
}

/**
 * _add_invoice_monetary_total_nodes (account_edi_xml_ubl_21_jo.py:271-321):
 * the tax-exclusive amount is the sum of the lines' gross subtotals, the
 * allowance total the sum of their discounts, and the tax-inclusive amount
 * adds the aggregated tax amounts back to the difference. JO forces
 * document_type 'invoice', so the tag is the legal monetary total.
 */
export function joMonetaryTotals(input: {
  readonly baseLines: readonly BaseLineWithDetails[];
  readonly totalGroupingFunction: GroupingFunction<JoTaxGroupingKey>;
  readonly isSalesRefund: boolean;
  readonly documentType?: string;
}): JoMonetaryTotals {
  let allowanceTotalAmount = 0.0;
  let taxExclusiveAmount = 0.0;
  for (const baseLine of input.baseLines) {
    const gross = grossOf(baseLine);
    allowanceTotalAmount += gross.discountAmountCurrency;
    taxExclusiveAmount += gross.grossSubtotalCurrency;
  }
  let taxInclusiveAmount = taxExclusiveAmount - allowanceTotalAmount;
  for (const [mapKey, values] of aggregateBaseLines(input.baseLines, input.totalGroupingFunction)) {
    if (mapKey !== null) {
      taxInclusiveAmount += values.taxAmountCurrency;
    }
  }
  const documentType = input.documentType ?? 'invoice';
  return {
    taxExclusiveAmount,
    taxInclusiveAmount,
    allowanceTotalAmount,
    prepaidAmount: input.isSalesRefund ? 0.0 : null,
    payableAmount: taxInclusiveAmount,
    monetaryTotalTag:
      documentType === 'invoice' || documentType === 'credit_note'
        ? 'cac:LegalMonetaryTotal'
        : 'cac:RequestedMonetaryTotal',
  };
}

/** The LegalMonetaryTotal node values of _add_invoice_monetary_total_nodes (account_edi_xml_ubl_21_jo.py:312-321). */
export function joMonetaryTotalNode(input: {
  readonly totals: JoMonetaryTotals;
  readonly currencyName: string;
}): XmlNode {
  const totals = input.totals;
  return {
    'cbc:TaxExclusiveAmount': {
      _text: joFormatFloat(totals.taxExclusiveAmount),
      currencyID: input.currencyName,
    },
    'cbc:TaxInclusiveAmount': {
      _text: joFormatFloat(totals.taxInclusiveAmount),
      currencyID: input.currencyName,
    },
    'cbc:AllowanceTotalAmount': {
      _text: joFormatFloat(totals.allowanceTotalAmount),
      currencyID: input.currencyName,
    },
    'cbc:PrepaidAmount':
      totals.prepaidAmount === null
        ? null
        : {
            _text: joFormatFloat(totals.prepaidAmount),
            currencyID: input.currencyName,
          },
    'cbc:PayableAmount': {
      _text: joFormatFloat(totals.payableAmount),
      currencyID: input.currencyName,
    },
  };
}

/**
 * _add_document_tax_total_nodes (account_edi_xml_ubl_21_jo.py:254-269): no
 * TaxTotal for an income-taxpayer company; fixed taxes are left out of the
 * document grouping; only a sales refund keeps the TaxSubtotal list.
 */
export function joDocumentTaxTotal(input: {
  readonly isIncomeTaxPayer: boolean;
  readonly isSalesRefund: boolean;
  readonly baseLines: readonly BaseLineWithDetails[];
  readonly taxGroupingFunction: GroupingFunction<JoTaxGroupingKey>;
  readonly currencyName: string;
}): XmlNode | null {
  if (input.isIncomeTaxPayer) {
    return null;
  }
  const groupingFunction: GroupingFunction<JoTaxGroupingKey> = (baseLine, taxData) => {
    if (taxData && taxData.tax.amountType === 'fixed') {
      return null;
    }
    return input.taxGroupingFunction(baseLine, taxData);
  };
  let totalTaxAmount = 0.0;
  const taxSubtotals: XmlNode[] = [];
  for (const [mapKey, values] of aggregateBaseLines(input.baseLines, groupingFunction)) {
    if (mapKey === null) {
      continue;
    }
    totalTaxAmount += values.taxAmountCurrency;
    taxSubtotals.push(
      joDocumentTaxSubtotalNode({
        groupingKey: values.groupingKey!,
        taxableAmountCurrency: values.baseAmountCurrency,
        taxAmountCurrency: values.taxAmountCurrency,
        currencyName: input.currencyName,
      }),
    );
  }
  return {
    'cbc:TaxAmount': {
      _text: joFormatFloat(totalTaxAmount),
      currencyID: input.currencyName,
    },
    'cac:TaxSubtotal': input.isSalesRefund ? taxSubtotals : null,
    'cac:WithholdingTaxTotal': null,
  };
}

/**
 * _add_document_line_tax_total_nodes (account_edi_xml_ubl_21_jo.py:413-455):
 * no TaxTotal for an income-taxpayer company; the TaxAmount is the sum of the
 * percent taxes only, RoundingAmount is the line's tax-included total, and
 * every subtotal reports the line's tax-excluded total as its taxable amount.
 */
export function joLineTaxTotal(input: {
  readonly baseLine: BaseLineWithDetails;
  readonly taxGroupingFunction: GroupingFunction<JoTaxGroupingKey>;
  readonly isIncomeTaxPayer: boolean;
  readonly currencyName: string;
}): XmlNode | null {
  if (input.isIncomeTaxPayer) {
    return null;
  }
  let totalTaxAmountPercent = 0.0;
  const taxSubtotals: XmlNode[] = [];
  for (const [mapKey, values] of aggregateBaseLineTaxDetails(
    input.baseLine,
    input.taxGroupingFunction,
  )) {
    if (mapKey === null) {
      continue;
    }
    const groupingKey = values.groupingKey!;
    if (groupingKey.amountType === 'percent') {
      totalTaxAmountPercent += values.taxAmountCurrency;
    }
    taxSubtotals.push(
      joLineTaxSubtotalNode({
        groupingKey,
        taxableAmountCurrency: input.baseLine.taxDetails.totalExcludedCurrency,
        taxAmountCurrency: values.taxAmountCurrency,
        currencyName: input.currencyName,
      }),
    );
  }
  return {
    'cbc:TaxAmount': {
      _text: joFormatFloat(totalTaxAmountPercent),
      currencyID: input.currencyName,
    },
    'cbc:RoundingAmount': {
      _text: joFormatFloat(input.baseLine.taxDetails.totalIncludedCurrency),
      currencyID: input.currencyName,
    },
    'cac:TaxSubtotal': taxSubtotals,
  };
}

/**
 * _get_document_allowance_charge_node (account_edi_xml_ubl_21_jo.py:327-343):
 * one document-level AllowanceCharge that recaps the line discounts. The
 * caller places it under cac:AllowanceCharge
 * (_add_document_allowance_charge_nodes, :323-325).
 */
export function joDocumentAllowanceCharge(input: {
  readonly baseLines: readonly BaseLineWithDetails[];
  readonly currencyName: string;
}): XmlNode {
  let discountAmount = 0.0;
  for (const baseLine of input.baseLines) {
    discountAmount += grossOf(baseLine).discountAmountCurrency;
  }
  return {
    'cbc:ChargeIndicator': { _text: 'false' },
    'cbc:AllowanceChargeReason': { _text: 'discount' },
    'cbc:Amount': {
      _text: joFormatFloat(discountAmount),
      currencyID: input.currencyName,
    },
  };
}

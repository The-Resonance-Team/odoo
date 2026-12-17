// Pure ports of the UBL document-line amount helpers of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_20.py
//   _add_document_line_total_vals                    :904-923
//   _add_document_line_gross_subtotal_and_discount_vals :925-966
//   _get_line_discount_allowance_charge_node          :1024-1039
//   _get_line_fixed_tax_allowance_charge_nodes        :1041-1061
//
// The tax aggregation behind these helpers stays in the tax engine: the
// caller supplies the aggregated amounts and the grouping-function decision.

import { roundCurrency } from '@odoo/pkg-currency';
import { floatIsZero } from '@odoo/pkg-currency/float-round';

import { formatFloat } from './float-fmt';
import type { XmlNode } from './address';

export interface CurrencyRef {
  /** res.currency.rounding. */
  readonly rounding: number;
  /** res.currency.decimal_places. */
  readonly decimalPlaces: number;
  readonly name?: string;
}

export interface FixedTaxAmount {
  readonly amountType: string;
  readonly amount: number;
  readonly amountCurrency: number;
  /** The total grouping function keeps this tax. */
  readonly includedInTotal: boolean;
}

export interface DocumentLineTotalInput {
  readonly totalExcluded: number;
  readonly totalExcludedCurrency: number;
  readonly deltaTotalExcluded: number;
  readonly deltaTotalExcludedCurrency: number;
  readonly fixedTaxesAsAllowanceCharges: boolean;
  readonly fixedTaxes: readonly FixedTaxAmount[];
}

export interface DocumentLineTotal {
  readonly totalExcluded: number;
  readonly totalExcludedCurrency: number;
  readonly totalFixedTaxes: number;
  readonly totalFixedTaxesCurrency: number;
}

/**
 * _add_document_line_total_vals (account_edi_xml_ubl_20.py:904-923): the
 * total excluded is the base total plus its delta plus the fixed taxes that
 * are exported as allowance/charges and kept by the total grouping function.
 */
export function computeDocumentLineTotal(input: DocumentLineTotalInput): DocumentLineTotal {
  let totalFixedTaxes = 0;
  let totalFixedTaxesCurrency = 0;
  for (const fixedTax of input.fixedTaxes) {
    if (
      input.fixedTaxesAsAllowanceCharges &&
      fixedTax.amountType === 'fixed' &&
      fixedTax.includedInTotal
    ) {
      totalFixedTaxes += fixedTax.amount;
      totalFixedTaxesCurrency += fixedTax.amountCurrency;
    }
  }
  return {
    totalFixedTaxes,
    totalFixedTaxesCurrency,
    totalExcluded: input.totalExcluded + input.deltaTotalExcluded + totalFixedTaxes,
    totalExcludedCurrency:
      input.totalExcludedCurrency + input.deltaTotalExcludedCurrency + totalFixedTaxesCurrency,
  };
}

export interface RecyclingContributionTaxAmount {
  readonly rawTaxAmount: number;
  readonly rawTaxAmountCurrency: number;
  readonly taxAmount: number;
  readonly taxAmountCurrency: number;
}

export interface GrossSubtotalInput {
  readonly rawTotalExcluded: number;
  readonly rawTotalExcludedCurrency: number;
  readonly totalExcluded: number;
  readonly totalExcludedCurrency: number;
  readonly recyclingContributionTaxes: readonly RecyclingContributionTaxAmount[];
  readonly discount: number;
  readonly priceUnit: number;
  readonly quantity: number;
  /** Base line rate, currency units per company currency unit. */
  readonly rate: number;
  readonly companyCurrency: CurrencyRef;
  readonly currency: CurrencyRef;
}

export interface GrossSubtotalResult {
  readonly discountAmount: number;
  readonly discountAmountCurrency: number;
  readonly grossSubtotal: number;
  readonly grossSubtotalCurrency: number;
  readonly grossPriceUnit: number;
  readonly grossPriceUnitCurrency: number;
}

/**
 * _add_document_line_gross_subtotal_and_discount_vals
 * (account_edi_xml_ubl_20.py:925-966): recycling contribution taxes are
 * removed from the excluded totals first, the gross subtotal is the excluded
 * total divided back by the discount factor (or the raw unit price times
 * quantity at a 100% discount), and the discount is gross minus excluded.
 */
export function computeGrossSubtotalAndDiscount(input: GrossSubtotalInput): GrossSubtotalResult {
  let rawTotalExcludedCurrency = input.rawTotalExcludedCurrency;
  let rawTotalExcluded = input.rawTotalExcluded;
  let totalExcludedCurrency = input.totalExcludedCurrency;
  let totalExcluded = input.totalExcluded;
  for (const tax of input.recyclingContributionTaxes) {
    rawTotalExcludedCurrency -= tax.rawTaxAmountCurrency;
    rawTotalExcluded -= tax.rawTaxAmount;
    totalExcludedCurrency -= tax.taxAmountCurrency;
    totalExcluded -= tax.taxAmount;
  }
  const discountFactor = 1 - input.discount / 100;
  let grossSubtotalCurrency: number;
  let grossSubtotal: number;
  if (discountFactor !== 0) {
    grossSubtotalCurrency = roundCurrency(
      rawTotalExcludedCurrency / discountFactor,
      input.currency.rounding,
    );
    grossSubtotal = roundCurrency(
      rawTotalExcluded / discountFactor,
      input.companyCurrency.rounding,
    );
  } else {
    grossSubtotalCurrency = roundCurrency(
      input.priceUnit * input.quantity,
      input.currency.rounding,
    );
    grossSubtotal = roundCurrency(
      grossSubtotalCurrency / input.rate,
      input.companyCurrency.rounding,
    );
  }
  let grossPriceUnitCurrency: number;
  let grossPriceUnit: number;
  if (input.quantity === 0 || discountFactor === 0) {
    grossPriceUnitCurrency = input.priceUnit;
    grossPriceUnit = roundCurrency(input.priceUnit / input.rate, input.companyCurrency.rounding);
  } else {
    grossPriceUnitCurrency = grossSubtotalCurrency / input.quantity;
    grossPriceUnit = grossSubtotal / input.quantity;
  }
  return {
    discountAmountCurrency: grossSubtotalCurrency - totalExcludedCurrency,
    discountAmount: grossSubtotal - totalExcluded,
    grossSubtotalCurrency,
    grossSubtotal,
    grossPriceUnitCurrency,
    grossPriceUnit,
  };
}

export interface DiscountNodeInput {
  readonly discountAmount: number;
  readonly currencyDecimalPlaces: number;
  readonly currencyName?: string;
}

/**
 * _get_line_discount_allowance_charge_node
 * (account_edi_xml_ubl_20.py:1024-1039): no node for a zero discount at the
 * currency precision; a positive discount is an allowance, a negative one a
 * charge with the reason code 95.
 */
export function getLineDiscountAllowanceChargeNode(input: DiscountNodeInput): XmlNode | null {
  if (floatIsZero(input.discountAmount, { precisionDigits: input.currencyDecimalPlaces })) {
    return null;
  }
  return {
    'cbc:ChargeIndicator': { _text: input.discountAmount > 0 ? 'false' : 'true' },
    'cbc:AllowanceChargeReasonCode': { _text: '95' },
    'cbc:Amount': {
      _text: formatFloat(Math.abs(input.discountAmount), input.currencyDecimalPlaces),
      currencyID: input.currencyName,
    },
  };
}

export interface FixedTaxNodeInput {
  readonly taxName: string;
  readonly taxAmount: number;
  readonly currencyDecimalPlaces: number;
  readonly currencyName?: string;
}

/**
 * _get_line_fixed_tax_allowance_charge_nodes
 * (account_edi_xml_ubl_20.py:1041-1061): one node per recycling contribution
 * tax, a charge (AEO) when positive and an allowance (100) when negative.
 */
export function getLineFixedTaxAllowanceChargeNodes(
  taxes: readonly FixedTaxNodeInput[],
): XmlNode[] {
  return taxes.map((tax) => ({
    'cbc:ChargeIndicator': { _text: tax.taxAmount > 0 ? 'true' : 'false' },
    'cbc:AllowanceChargeReasonCode': { _text: tax.taxAmount > 0 ? 'AEO' : '100' },
    'cbc:AllowanceChargeReason': { _text: tax.taxName },
    'cbc:Amount': {
      _text: formatFloat(Math.abs(tax.taxAmount), tax.currencyDecimalPlaces),
      currencyID: tax.currencyName,
    },
  }));
}

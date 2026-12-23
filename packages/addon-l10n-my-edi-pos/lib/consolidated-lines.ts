// Pure line aggregation and line node values for PoS consolidated invoices.
// Source: odoo-old/addons/l10n_my_edi_pos/models/account_edi_xml_ubl_my.py
// The tax engine (_add_tax_details_in_base_lines, _round_base_lines_tax_details)
// runs in the caller; these functions consume base lines that already carry
// their computed and rounded tax details.

import { consolidatedLineName } from '@odoo/addon-l10n-my-edi';
import type { BaseLineTaxData, BaseLineTaxDetails } from '@odoo/pkg-tax';
import { formatFloat } from '@odoo/addon-account-edi-ubl-cii';

/** The subset of an Odoo base line read by the aggregation (:113-191). */
export interface BaseLineForConsolidation {
  readonly isRefund?: boolean;
  /** Percent. */
  readonly discount?: number;
  readonly priceUnit: number;
  /** Foreign amount per unit of company currency. */
  readonly rate: number;
  readonly quantity: number;
  readonly taxDetails: BaseLineTaxDetails;
}

export interface ConsolidatedOrderBaseLines {
  readonly name: string;
  readonly sequenceNumber: number;
  readonly isRefund: boolean;
  readonly baseLines: readonly BaseLineForConsolidation[];
}

export interface ConsolidatedBaseLine {
  readonly taxIds: readonly number[];
  /** The tax records, in first-occurrence order (Odoo's recordset union). */
  readonly taxes: readonly BaseLineTaxData['tax'][];
  readonly priceUnit: number;
  readonly discountAmount: number;
  readonly discountAmountCurrency: number;
  readonly quantity: number;
  readonly currencyId: number;
  readonly taxDetails: BaseLineTaxDetails;
  readonly lineName: string;
}

const TAX_DETAIL_KEYS = [
  'rawTotalExcludedCurrency',
  'totalExcludedCurrency',
  'rawTotalExcluded',
  'totalExcluded',
  'rawTotalIncludedCurrency',
  'totalIncludedCurrency',
  'rawTotalIncluded',
  'totalIncluded',
  'deltaTotalExcludedCurrency',
  'deltaTotalExcluded',
] as const;

type TaxDetailKey = (typeof TAX_DETAIL_KEYS)[number];
type TaxDetailSums = Record<TaxDetailKey, number>;

function zeroTaxDetails(): TaxDetailSums {
  return {
    rawTotalExcludedCurrency: 0,
    totalExcludedCurrency: 0,
    rawTotalExcluded: 0,
    totalExcluded: 0,
    rawTotalIncludedCurrency: 0,
    totalIncludedCurrency: 0,
    rawTotalIncluded: 0,
    totalIncluded: 0,
    deltaTotalExcludedCurrency: 0,
    deltaTotalExcluded: 0,
  };
}

function scaledTaxData(taxData: BaseLineTaxData, sign: number): BaseLineTaxData {
  return {
    ...taxData,
    rawBaseAmountCurrency: sign * taxData.rawBaseAmountCurrency,
    rawBaseAmount: sign * taxData.rawBaseAmount,
    rawTaxAmountCurrency: sign * taxData.rawTaxAmountCurrency,
    rawTaxAmount: sign * taxData.rawTaxAmount,
    baseAmountCurrency: sign * taxData.baseAmountCurrency,
    baseAmount: sign * taxData.baseAmount,
    taxAmountCurrency: sign * taxData.taxAmountCurrency,
    taxAmount: sign * taxData.taxAmount,
  };
}

function addedTaxData(
  base: BaseLineTaxData,
  taxData: BaseLineTaxData,
  sign: number,
): BaseLineTaxData {
  return {
    ...base,
    rawBaseAmountCurrency: base.rawBaseAmountCurrency + sign * taxData.rawBaseAmountCurrency,
    rawBaseAmount: base.rawBaseAmount + sign * taxData.rawBaseAmount,
    rawTaxAmountCurrency: base.rawTaxAmountCurrency + sign * taxData.rawTaxAmountCurrency,
    rawTaxAmount: base.rawTaxAmount + sign * taxData.rawTaxAmount,
    baseAmountCurrency: base.baseAmountCurrency + sign * taxData.baseAmountCurrency,
    baseAmount: base.baseAmount + sign * taxData.baseAmount,
    taxAmountCurrency: base.taxAmountCurrency + sign * taxData.taxAmountCurrency,
    taxAmount: base.taxAmount + sign * taxData.taxAmount,
  };
}

/**
 * `_add_consolidated_invoice_base_lines_vals` (account_edi_xml_ubl_my.py:113-191):
 * aggregates every order of one consolidated line into a single base line.
 *
 * Refund base lines are negated. Tax details and per-tax amounts are summed
 * per tax, keeping the first-occurrence order of the taxes. The price unit is
 * the undiscounted total, and the discount amount is the difference between
 * that total and the discounted totals, so the later gross-subtotal builder
 * can restore both values from it. The line name is `first-last` for several
 * orders.
 *
 * The Odoo result also goes through `_prepare_base_line_for_taxes_computation`,
 * which defaults the discount percentage to 0; the amount fields are kept
 * instead, as Odoo stores them.
 */
export function consolidateBaseLines(input: {
  readonly ordersPerLine: readonly (readonly ConsolidatedOrderBaseLines[])[];
  readonly currencyId: number;
}): ConsolidatedBaseLine[] {
  return input.ordersPerLine.map((orders) => {
    const taxDetails = zeroTaxDetails();
    const taxesData = new Map<number, BaseLineTaxData>();
    const taxes = new Map<number, BaseLineTaxData['tax']>();

    for (const order of orders) {
      for (const baseLine of order.baseLines) {
        const sign = baseLine.isRefund ? -1 : 1;
        for (const key of TAX_DETAIL_KEYS) {
          taxDetails[key] += sign * baseLine.taxDetails[key];
        }
        for (const taxData of baseLine.taxDetails.taxesData) {
          if (!taxes.has(taxData.tax.id)) {
            taxes.set(taxData.tax.id, taxData.tax);
          }
          const existing = taxesData.get(taxData.tax.id);
          taxesData.set(
            taxData.tax.id,
            existing ? addedTaxData(existing, taxData, sign) : scaledTaxData(taxData, sign),
          );
        }
      }
    }

    const totalAmountDiscounted = taxDetails.totalExcluded + taxDetails.deltaTotalExcluded;
    const totalAmountDiscountedCurrency =
      taxDetails.totalExcludedCurrency + taxDetails.deltaTotalExcludedCurrency;

    let totalAmount = 0;
    let totalAmountCurrency = 0;
    for (const order of orders) {
      for (const baseLine of order.baseLines) {
        const sign = baseLine.isRefund ? -1 : 1;
        const discountFactor = 1 - (baseLine.discount ?? 0) / 100.0;
        if (discountFactor) {
          totalAmount += sign * (baseLine.taxDetails.rawTotalExcluded / discountFactor);
          totalAmountCurrency +=
            sign * (baseLine.taxDetails.rawTotalExcludedCurrency / discountFactor);
        } else {
          totalAmount += sign * ((baseLine.priceUnit / baseLine.rate) * baseLine.quantity);
          totalAmountCurrency += sign * (baseLine.priceUnit * baseLine.quantity);
        }
      }
    }

    return {
      taxIds: [...taxes.keys()],
      taxes: [...taxes.values()],
      priceUnit: totalAmountCurrency,
      discountAmount: totalAmount - totalAmountDiscounted,
      discountAmountCurrency: totalAmountCurrency - totalAmountDiscountedCurrency,
      quantity: 1.0,
      currencyId: input.currencyId,
      taxDetails: { ...taxDetails, taxesData: [...taxesData.values()] },
      lineName: consolidatedLineName(orders),
    };
  });
}

/**
 * `_add_document_line_item_nodes` (account_edi_xml_ubl_my.py:387-401): a
 * consolidated line has no product; its item is named after the line and
 * classified as '004' (consolidated general public) in the 'CLASS' list.
 */
export function consolidatedItemNode(lineName: string): {
  readonly 'cac:Item': {
    readonly 'cbc:Description': { readonly _text: string };
    readonly 'cbc:Name': { readonly _text: string };
    readonly 'cac:CommodityClassification': {
      readonly 'cbc:ItemClassificationCode': {
        readonly _text: '004';
        readonly listID: 'CLASS';
      };
    };
  };
} {
  return {
    'cac:Item': {
      'cbc:Description': { _text: lineName },
      'cbc:Name': { _text: lineName },
      'cac:CommodityClassification': {
        'cbc:ItemClassificationCode': { _text: '004', listID: 'CLASS' },
      },
    },
  };
}

/**
 * `_add_document_line_amount_nodes` (account_edi_xml_ubl_my.py:403-415): the
 * consolidated line adds its tax-excluded total as an item price extension,
 * in the document currency.
 */
export function consolidatedItemPriceExtension(input: {
  readonly totalExcluded: number;
  readonly currencyName: string;
  readonly currencyDecimalPlaces: number;
}): {
  readonly 'cac:ItemPriceExtension': {
    readonly 'cbc:Amount': {
      readonly _text: string | null;
      readonly currencyID: string;
    };
  };
} {
  return {
    'cac:ItemPriceExtension': {
      'cbc:Amount': {
        _text: formatFloat(input.totalExcluded, input.currencyDecimalPlaces),
        currencyID: input.currencyName,
      },
    },
  };
}

export interface GrossSubtotalAndDiscountValues {
  discountAmount: number;
  discountAmountCurrency: number;
  grossPriceUnit: number;
  grossPriceUnitCurrency: number;
}

/**
 * `_add_document_line_gross_subtotal_and_discount_vals`
 * (account_edi_xml_ubl_my.py:417-435): grouping loses the discount percentage,
 * so the aggregated base line's pre-computed discount amounts replace the
 * base values, and the gross price unit (which excludes discounts) is the
 * base gross plus that discount.
 */
export function consolidatedGrossSubtotalAndDiscount<T extends GrossSubtotalAndDiscountValues>(
  superValues: T,
  baseLineDiscount: {
    readonly discountAmount: number;
    readonly discountAmountCurrency: number;
  },
): T {
  const values: GrossSubtotalAndDiscountValues = { ...superValues };
  for (const suffix of ['', 'Currency'] as const) {
    const discountAmount = baseLineDiscount[`discountAmount${suffix}`];
    values[`discountAmount${suffix}`] = discountAmount;
    values[`grossPriceUnit${suffix}`] += discountAmount;
  }
  return { ...superValues, ...values };
}

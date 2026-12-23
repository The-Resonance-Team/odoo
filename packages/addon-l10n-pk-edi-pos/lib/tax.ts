// Tax details and per-line FBR item values.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_order.py:200-280 and
// point_of_sale/models/pos_order_line.py:286-334 at Odoo 20 commit
// 67611077d3ee. The tax math itself is pkg-tax's document computation.

import { floatRound } from '@odoo/pkg-currency/float-round';
import {
  computeBaseLinesTaxDetails,
  type BaseLineInput,
  type BaseLineTaxData,
  type BaseLineWithDetails,
  type CompanyInput,
} from '@odoo/pkg-tax';

import { pkIsFurtherTax } from './further-tax';
import { pkReportedLines } from './lines';
import { pkIsRefundOrNegative, pkOrderUsin } from './order';
import { pySlice, pythonSum } from './py';
import type { PkPosLine, PkPosOrder } from './types';

/**
 * `_prepare_base_lines_for_taxes_computation`
 * (point_of_sale/models/pos_order_line.py:286-334): one pkg-tax base line per
 * POS line, with the refund document's quantity sign flip. Fiscal position,
 * account and partner fields feed the accounting lines, not the amounts, and
 * stay with the caller.
 */
export function pkPosBaseLines(order: PkPosOrder, lines: readonly PkPosLine[]): BaseLineInput[] {
  const refundDocument = order.isRefundDocument ?? pkIsRefundOrNegative(order);
  return lines.map((line) => ({
    id: line.id,
    priceUnit: line.priceUnit,
    quantity: line.qty * (refundDocument ? -1 : 1),
    discount: line.discount ?? 0,
    taxes: line.taxes,
    currency: order.currency,
    rate: order.currencyRate ?? 1,
    isRefund: refundDocument,
  }));
}

/**
 * `_add_tax_details_in_base_lines` then `_round_base_lines_tax_details`
 * (account/models/account_tax.py:1823-1833 and 2229-2339), through pkg-tax's
 * document computation.
 */
export function pkBaseLinesTaxDetails(
  order: PkPosOrder,
  lines: readonly PkPosLine[],
): BaseLineWithDetails[] {
  return computeBaseLinesTaxDetails(pkPosBaseLines(order, lines), order.company);
}

/**
 * `_l10n_pk_edi_pos_sale_base` (models/pos_order.py:214-218): price the line
 * again without its discount, to get the undiscounted base.
 */
export function pkSaleBase(
  baseLine: BaseLineInput,
  priceUnit: number,
  company: CompanyInput,
): number {
  const saleLine: BaseLineInput = { ...baseLine, priceUnit, discount: 0 };
  const [computed] = computeBaseLinesTaxDetails([saleLine], company);
  return computed?.taxDetails.rawTotalExcludedCurrency ?? 0;
}

/**
 * `_l10n_pk_edi_pos_tax_rate` (models/pos_order.py:200-212): a percent tax
 * adds its amount, another kind derives the rate from its raw amount over
 * `base`; further tax stays out because the FBR reports it in its own field.
 * The FBR expects a percentage with at most two decimals.
 */
export function pkTaxRate(taxesData: readonly BaseLineTaxData[], base: number): number {
  let rate = 0;
  for (const taxData of taxesData) {
    if (pkIsFurtherTax(taxData.tax)) continue;
    if (taxData.tax.amountType === 'percent') rate += taxData.tax.amount;
    else if (base !== 0) rate += (taxData.rawTaxAmountCurrency / base) * 100;
  }
  return floatRound(rate, { precisionDigits: 2 });
}

/** One entry of the FBR `Items` list (models/pos_order.py:260-278). */
export interface PkFbrItem {
  readonly ItemCode: string | null;
  readonly ItemName: string;
  readonly Quantity: number;
  readonly PCTCode: string;
  readonly TaxRate: number;
  readonly SaleValue: number;
  readonly Discount: number;
  readonly FurtherTax: number;
  readonly TaxCharged: number;
  readonly TotalAmount: number;
  readonly InvoiceType: 1 | 3 | 11 | 12;
  readonly RefUSIN: string | null;
}

/**
 * `_l10n_pk_edi_pos_line_details` (models/pos_order.py:220-280): one FBR item
 * per reported line. SaleValue is the price before any discount; a 3rd
 * Schedule product is taxed on its printed retail price whatever the shop
 * charges, so it starts from the sales price. TaxRate must match the base the
 * FBR recomputes the tax on, so a 3rd Schedule product uses that same
 * undiscounted retail base. 1/3 are a sale/refund, 11/12 their 3rd Schedule
 * counterparts.
 */
export function pkLineDetails(order: PkPosOrder): PkFbrItem[] {
  const currency = order.currency;
  const round = (amount: number): number =>
    floatRound(amount, { precisionRounding: currency.rounding });
  const isRefund = pkIsRefundOrNegative(order);
  const lines = pkReportedLines(order);
  const baseLines = pkBaseLinesTaxDetails(order, lines);
  const items: PkFbrItem[] = [];
  baseLines.forEach((baseLine, index) => {
    const line = lines[index]!;
    const product = line.product;
    const taxDetails = baseLine.taxDetails;
    const taxesData = taxDetails.taxesData;
    const third = product.isFbr3rdSchedule === true;

    // The FBR reports further tax in its own field, apart from the sales tax.
    const furtherTax = round(
      pythonSum(
        taxesData.filter((data) => pkIsFurtherTax(data.tax)).map((data) => data.taxAmountCurrency),
      ),
    );
    const taxCharged = round(
      pythonSum(
        taxesData.filter((data) => !pkIsFurtherTax(data.tax)).map((data) => data.taxAmountCurrency),
      ),
    );
    const untaxed = round(taxDetails.totalExcludedCurrency + taxDetails.deltaTotalExcludedCurrency);

    const saleBase = pkSaleBase(
      baseLine,
      third ? product.listPrice : baseLine.priceUnit,
      order.company,
    );
    const saleValue = round(saleBase);

    const rateBase = third ? saleBase : taxDetails.rawTotalExcludedCurrency;
    const taxRate = pkTaxRate(taxesData, rateBase);

    const invoiceType = isRefund ? (third ? 12 : 3) : third ? 11 : 1;
    const refUsin = isRefund && line.refundedOrder ? pkOrderUsin(line.refundedOrder) : null;

    items.push({
      // An Odoo Char stores an empty value as False.
      ItemCode: product.defaultCode || null,
      ItemName: pySlice(line.fullProductName || product.displayName, 150),
      Quantity: baseLine.quantity,
      PCTCode: pySlice((product.hsCode ?? '').replaceAll('.', ''), 8),
      TaxRate: taxRate,
      SaleValue: saleValue,
      // The FBR reads the discount as the gap between that base and what is charged.
      Discount: round(saleValue - untaxed),
      FurtherTax: furtherTax,
      TaxCharged: taxCharged,
      TotalAmount: round(untaxed + taxCharged + furtherTax),
      InvoiceType: invoiceType,
      RefUSIN: refUsin,
    });
  });
  return items;
}

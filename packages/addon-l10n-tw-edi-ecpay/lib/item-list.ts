/**
 * ECPay item list and its amount adjustments.
 *
 * l10n_tw_edi_ecpay/models/account_move.py:461-580
 * `_l10n_tw_edi_prepare_item_list`. The tax computation itself
 * (`_prepare_product_base_line_for_taxes_computation`,
 * `_add_tax_details_in_base_line`, `_round_base_lines_tax_details`) belongs to
 * addon-account and pkg-tax; this module takes their results as plain values:
 * each line carries its raw excluded/included totals, its rounded first tax
 * amount (already rounded per tax record for B2B, see Odoo :532-535) and its
 * taxes.
 */

import type { EcpayLineLike } from './ecpay';
import { floatRound } from './round';
import { determineTaxTypes } from './tax-type';
import { convertUtcTimeToTwTime } from './time';

/** One product invoice line with the values the Odoo tax engine computed. */
export interface EcpayItemLine extends EcpayLineLike {
  /** `account.move.line.label`; the payload keeps its first 100 characters. */
  readonly label: string;
  /** The signed line quantity; the payload uses its absolute value. */
  readonly quantity: number;
  /** `product_uom_id.name`, or false when the line has no UoM. */
  readonly uomName?: string | false;
  /**
   * `l10n_tw_edi_ecpay_item_sequence`: written as the 1-based line index on the
   * invoice, and copied from the reversed invoice on a credit note.
   */
  readonly itemSequence?: number;
  /** `tax_details.raw_total_excluded`. */
  readonly rawTotalExcluded: number;
  /** `tax_details.raw_total_included`. */
  readonly rawTotalIncluded: number;
  /** `tax_details.taxes_data[0].tax_amount`, rounded like the invoice. */
  readonly firstTaxAmount: number;
}

/** One reconciled partial of the reversed invoice (`_get_all_reconciled_invoice_partials`). */
export interface EcpayReconciledPartial {
  readonly amount: number;
  readonly isExchange?: boolean;
  readonly isCaba?: boolean;
}

/** The allowance-only inputs of the credit-note adjustment (Odoo :546-559). */
export interface EcpayAllowanceAdjustment {
  readonly reconciledPartials: readonly EcpayReconciledPartial[];
  readonly reversedEntryInvoiceCurrencyRate: number;
  readonly invoiceCurrencyRate: number;
}

export interface PrepareItemListInput {
  readonly isB2b: boolean;
  readonly isAllowance: boolean;
  readonly lines: readonly EcpayItemLine[];
  readonly amountUntaxedSigned: number;
  readonly amountTotalSigned: number;
  readonly currencyRounding: number;
  /** `l10n_tw_edi_ecpay_invoice_id`, B2B allowance only. */
  readonly originalInvoiceNumber?: string | false;
  /** `l10n_tw_edi_invoice_create_date`, B2B allowance only. */
  readonly originalInvoiceDate?: Date;
  readonly allowance?: EcpayAllowanceAdjustment;
}

/** An `Items` entry or a B2B `Details` entry; absent keys are not serialized. */
export interface EcpayItem {
  ItemSeq?: number;
  OriginalInvoiceNumber?: string | false;
  OriginalInvoiceDate?: string;
  OriginalSequenceNumber?: number;
  ItemName: string;
  ItemCount: number;
  ItemWord?: string | false;
  ItemPrice: number;
  ItemTaxType?: string | false;
  ItemAmount: number;
  ItemRemark?: string;
  ItemTax?: number;
}

export interface EcpayItemListResult {
  readonly itemsKey: 'Items' | 'Details';
  readonly items: readonly EcpayItem[];
  readonly salesAmount?: number;
  readonly totalAmount?: number;
  readonly allowanceAmount?: number;
  readonly taxAmount?: number;
}

/**
 * account_move.py:472-473: on an allowance whose reversed invoice uses the
 * same currency, the base line rate is replaced by the original invoice's
 * rate before tax details are computed. Returns the replacement rate, or
 * undefined when Odoo keeps the line's own rate.
 */
export function allowanceBaseLineRate(input: {
  readonly isAllowance: boolean;
  readonly reversedEntryCurrencyId?: number | string | false;
  readonly invoiceCurrencyId?: number | string | false;
  readonly reversedEntryInvoiceCurrencyRate: number;
}): number | undefined {
  if (
    !input.isAllowance ||
    input.reversedEntryCurrencyId === undefined ||
    input.reversedEntryCurrencyId === false
  ) {
    return undefined;
  }
  if (input.reversedEntryCurrencyId !== input.invoiceCurrencyId) {
    return undefined;
  }
  return input.reversedEntryInvoiceCurrencyRate;
}

function roundItemAmount(item: EcpayItem): void {
  item.ItemAmount = floatRound(item.ItemAmount, 0.01);
  item.ItemPrice = floatRound(item.ItemAmount / item.ItemCount, 0.01);
}

/**
 * account_move.py:461-580. Returns the `Items`/`Details` list and the
 * SalesAmount/TotalAmount/AllowanceAmount/TaxAmount keys Odoo writes into the
 * payload, instead of mutating a payload dict.
 *
 * Odoo mutates `line.l10n_tw_edi_ecpay_item_sequence` (:502-503); that ORM
 * write is the caller's, the returned ItemSeq is the same value.
 *
 * An empty line list or a zero-quantity line crashes Odoo (`item_list[-1]`,
 * division by zero); the rewrite throws a named Error instead.
 */
export function prepareItemList(input: PrepareItemListInput): EcpayItemListResult {
  const { taxType } = determineTaxTypes(input.lines);
  const items: EcpayItem[] = [];
  const firstTaxAmounts: number[] = [];
  let saleAmount = 0;
  let hasNegativeLines = false;

  if (
    input.isB2b &&
    input.isAllowance &&
    (!input.originalInvoiceDate || input.originalInvoiceNumber === undefined)
  ) {
    throw new Error('prepareItemList: a B2B allowance needs the original invoice number and date');
  }

  input.lines.forEach((line, index) => {
    const quantity = Math.abs(line.quantity);
    const excludedAmount = line.rawTotalExcluded;
    const includedAmount = line.rawTotalIncluded;
    let itemPrice: number;
    let itemAmount: number;
    let itemAmountTaxed = 0;

    if (input.isB2b) {
      itemPrice = floatRound(excludedAmount / quantity, 0.01);
      itemAmount = floatRound(excludedAmount, 0.01);
      if (itemPrice < 0) {
        hasNegativeLines = true;
      }
    } else {
      const firstTax = line.taxes[0];
      if (!input.isAllowance && firstTax && !firstTax.priceInclude) {
        itemPrice = floatRound(excludedAmount / quantity, 0.01);
        itemAmount = floatRound(excludedAmount, 0.01);
      } else {
        itemPrice = floatRound(includedAmount / quantity, 0.01);
        itemAmount = floatRound(includedAmount, 0.01);
      }
      itemAmountTaxed = floatRound(includedAmount, 0.01);
    }

    // Special-rate tax always reports the tax-included amount (:496-499).
    if (taxType === '4') {
      itemPrice = floatRound(includedAmount / quantity, 0.01);
      itemAmount = floatRound(includedAmount, 0.01);
    }

    const itemSequence = input.isAllowance ? line.itemSequence : index + 1;
    const uomName = line.uomName ?? false;

    if (input.isB2b && input.isAllowance) {
      items.push({
        OriginalInvoiceNumber: input.originalInvoiceNumber ?? false,
        OriginalInvoiceDate: convertUtcTimeToTwTime(input.originalInvoiceDate as Date),
        OriginalSequenceNumber: itemSequence,
        ItemName: line.label.slice(0, 100),
        ItemCount: quantity,
        ItemPrice: itemPrice,
        ItemAmount: itemAmount,
      });
    } else {
      items.push({
        ItemSeq: itemSequence,
        ItemName: line.label.slice(0, 100),
        ItemCount: quantity,
        ItemWord: uomName === false ? false : uomName.slice(0, 6),
        ItemPrice: itemPrice,
        ItemTaxType:
          taxType !== '4' && line.taxes.length > 0 ? (line.taxes[0]?.taxType ?? false) : '',
        ItemAmount: itemAmount,
        ItemRemark: uomName === false ? '' : `商品單位: ${uomName.slice(0, 6)}`,
      });
    }

    saleAmount += input.isB2b ? itemAmount : itemAmountTaxed;
    firstTaxAmounts.push(line.firstTaxAmount);
  });

  // Sale amount adjustment (:537-544).
  const amountOnInvoice =
    input.isB2b && taxType !== '4' ? input.amountUntaxedSigned : input.amountTotalSigned;
  const difference = floatRound(saleAmount, input.currencyRounding) - Math.abs(amountOnInvoice);
  if (difference !== 0) {
    const last = items.at(-1);
    if (!last) {
      throw new Error('prepareItemList: cannot adjust an empty item list');
    }
    last.ItemAmount -= difference;
    roundItemAmount(last);
    saleAmount -= difference;
  }

  // Credit note adjustment (:546-559).
  if (input.isAllowance) {
    let exchangeDifference = (input.allowance?.reconciledPartials ?? [])
      .filter((partial) => partial.isExchange && !partial.isCaba)
      .reduce((sum, partial) => sum + partial.amount, 0);
    if (exchangeDifference && input.isB2b && taxType !== '4') {
      const taxRate = Math.abs(input.amountUntaxedSigned) / Math.abs(input.amountTotalSigned);
      exchangeDifference = floatRound(exchangeDifference * taxRate, input.currencyRounding);
    }
    if (
      (input.allowance?.reversedEntryInvoiceCurrencyRate ?? 0) >
      (input.allowance?.invoiceCurrencyRate ?? 0)
    ) {
      exchangeDifference *= -1;
    }
    const last = items.at(-1);
    if (!last) {
      throw new Error('prepareItemList: cannot adjust an empty item list');
    }
    last.ItemAmount += exchangeDifference;
    roundItemAmount(last);
    saleAmount += exchangeDifference;
  }

  const result: {
    itemsKey: 'Items' | 'Details';
    items: EcpayItem[];
    salesAmount?: number;
    totalAmount?: number;
    allowanceAmount?: number;
    taxAmount?: number;
  } = {
    itemsKey: input.isB2b && input.isAllowance ? 'Details' : 'Items',
    items,
  };

  if (!input.isAllowance) {
    result.salesAmount = floatRound(saleAmount, input.currencyRounding);
  } else if (input.isB2b) {
    result.totalAmount = floatRound(saleAmount, input.currencyRounding);
  } else {
    result.allowanceAmount = floatRound(saleAmount, input.currencyRounding);
  }

  if (input.isB2b) {
    result.taxAmount =
      taxType !== '4' ? firstTaxAmounts.reduce((sum, amount) => sum + amount, 0) : 0;
    if (hasNegativeLines) {
      // ECPay derives ItemTax itself for positive lines; negative lines (e.g.
      // down payments) need it set explicitly (:577-580).
      firstTaxAmounts.forEach((taxAmount, index) => {
        items[index].ItemTax = taxAmount;
      });
    }
  }

  return result;
}

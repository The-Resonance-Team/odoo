// Port of the ETA invoice-line payload and its per-line totals.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:583-653.
// The tax amounts come from pkg-tax (the port of account.tax's document
// computation); this module keeps only the ETA-specific grouping and fields.

import {
  aggregateBaseLineTaxDetails,
  type BaseLineInput,
  type BaseLineTaxData,
  type BaseLineWithDetails,
  type GroupingKey,
  type TaxInput,
} from '@odoo/pkg-tax';

import { ediRound, floatCompare } from './rounding';
import { convertUomQuantity, etaWeightUnitType, type EtaUom, type WeightUom } from './uom';

/** `account.tax` plus its `l10n_eg_eta_code` (`T1_V009`, `T3_TBL02`, ...). */
export interface EtaTax extends TaxInput {
  readonly etaCode: string;
}

/** The ETA-relevant fields of one `account.move.line` with display_type product. */
export interface EtaInvoiceLine extends Omit<BaseLineInput, 'taxes'> {
  readonly taxes: readonly EtaTax[];
  /** `account.move.line.balance`, company currency, already rounded. */
  readonly balance: number;
  /** `product_uom_id.l10n_eg_unit_code_id.code`. */
  readonly unitType: string;
  /** `product_id.l10n_eg_eta_code or product_id.barcode or ''`. */
  readonly itemCode: string;
  /** `product_id.default_code or ''`. */
  readonly internalCode: string;
  /** `line.with_context(display_default_code=False).label`. */
  readonly description: string;
  /** `product_id.type`. */
  readonly productType: string;
  /** `product_id.weight`. */
  readonly productWeight: number;
  /** `line.product_uom_id`. */
  readonly lineUom: EtaUom | null;
  /** `line.product_id.uom_id`. */
  readonly productUom: EtaUom | null;
}

/** A line paired with the tax details pkg-tax computed for it. */
export interface EtaPreparedLine {
  readonly line: EtaInvoiceLine;
  readonly baseLine: BaseLineWithDetails;
}

export interface EtaTaxableItem {
  readonly taxType: string;
  readonly amount: number;
  readonly subType: string;
  readonly rate: number;
}

export interface EtaUnitValue {
  readonly currencySold: string;
  readonly amountEGP: number;
  readonly currencyExchangeRate?: number;
  readonly amountSold?: number;
}

export interface EtaInvoiceLineData {
  readonly description: string;
  readonly itemType: 'EGS' | 'GS1';
  readonly itemCode: string;
  readonly unitType: string;
  readonly quantity: number;
  readonly internalCode: string;
  readonly valueDifference: number;
  readonly totalTaxableFees: number;
  readonly itemsDiscount: number;
  readonly unitValue: EtaUnitValue;
  readonly discount: { readonly rate: number; readonly amount: number };
  readonly taxableItems: readonly EtaTaxableItem[];
  readonly salesTotal: number;
  readonly netTotal: number;
  readonly total: number;
  readonly weightUnitType?: 'KGM' | 'LB';
  readonly weightQuantity?: number;
}

export interface EtaLineTotals {
  readonly discountTotal: number;
  readonly totalPriceSubtotalBeforeDiscount: number;
}

export interface EtaInvoiceLinesOptions {
  readonly isExport: boolean;
  readonly currencyName: string;
  readonly companyCurrencyName: string;
  readonly weightUom: WeightUom;
  /** `_l10n_eg_edi_exchange_currency_rate()` of the move. */
  readonly currencyExchangeRate: number;
}

/** The ETA grouping key of taxable items, carrying the fields Odoo groups by. */
export interface EtaTaxGroupingKey extends GroupingKey {
  readonly taxType: string;
  readonly subType: string;
  readonly rate: number;
}

/** The document-wide tax-type grouping key of `taxTotals`. */
export interface EtaGlobalGroupingKey extends GroupingKey {
  readonly taxType: string;
}

/** `l10n_eg_eta_code.split('_')` uppercased; Odoo crashes without the second part. */
export function etaCodeParts(code: string): [string, string] {
  const [taxType, subType] = code.split('_');
  if (subType === undefined)
    throw new Error(`ETA tax code must look like 'T1_V009', got '${code}'`);
  return [taxType.toUpperCase(), subType.toUpperCase()];
}

function etaTaxRate(tax: EtaTax): number {
  return tax.amountType === 'fixed' ? 0 : Math.abs(tax.amount);
}

/**
 * `grouping_function_base_line` (account_move.py:497-507): tax amounts per
 * line, grouped by tax type, sub type and rate.
 */
export function etaLineGroupingFunction(
  baseLine: BaseLineWithDetails,
  taxData: BaseLineTaxData | null,
): EtaTaxGroupingKey | null {
  if (!taxData) return null;
  const tax = taxData.tax as EtaTax;
  const [taxType, subType] = etaCodeParts(tax.etaCode);
  const rate = etaTaxRate(tax);
  return { key: `${taxType}_${subType}_${rate}`, taxType, subType, rate };
}

/**
 * `grouping_function_global` (account_move.py:509-517): the whole document
 * grouped by tax type only.
 */
export function etaGlobalGroupingFunction(
  baseLine: BaseLineWithDetails,
  taxData: BaseLineTaxData | null,
): EtaGlobalGroupingKey | null {
  if (!taxData) return null;
  const [taxType] = etaCodeParts((taxData.tax as EtaTax).etaCode);
  return { key: taxType, taxType };
}

/** `grouping_function_total_amount` (account_move.py:519-520): one group per taxed base line. */
export function etaTotalGroupingFunction(
  baseLine: BaseLineWithDetails,
  taxData: BaseLineTaxData | null,
): GroupingKey | null {
  return taxData ? { key: 'total' } : null;
}

/**
 * `_l10n_eg_eta_prepare_invoice_lines_data` (account_move.py:583-653): one
 * ETA line per base line, with its taxable items, discount and totals.
 *
 * Odoo's `and/or` chains hide zero checks: a computed price or subtotal that
 * rounds to zero falls back to the next branch, which this port keeps.
 */
export function prepareEtaInvoiceLinesData(
  preparedLines: readonly EtaPreparedLine[],
  options: EtaInvoiceLinesOptions,
): { lines: EtaInvoiceLineData[]; totals: EtaLineTotals } {
  const lines: EtaInvoiceLineData[] = [];
  let discountTotal = 0.0;
  let totalPriceSubtotalBeforeDiscount = 0.0;

  for (const { line, baseLine } of preparedLines) {
    const taxDetails = baseLine.taxDetails;
    const aggregatedValues = aggregateBaseLineTaxDetails(baseLine, etaLineGroupingFunction);
    const discountIsNotFull = floatCompare(line.discount ?? 0, 100.0, { precisionDigits: 2 }) !== 0;

    const priceFromBalance = discountIsNotFull
      ? ediRound(Math.abs(line.balance! / line.quantity / (1 - (line.discount ?? 0) / 100.0)))
      : 0;
    const priceUnit = (line.quantity && priceFromBalance) || line.priceUnit;

    const subtotalFromBalance = discountIsNotFull
      ? ediRound(Math.abs(line.balance! / (1 - (line.discount ?? 0) / 100)))
      : 0;
    const priceSubtotalBeforeDiscount = subtotalFromBalance || ediRound(priceUnit * line.quantity);
    const discountAmount = ediRound(priceSubtotalBeforeDiscount - Math.abs(line.balance!));

    const taxableItems: EtaTaxableItem[] = [];
    for (const values of aggregatedValues.values()) {
      const groupingKey = values.groupingKey as EtaTaxGroupingKey | null;
      if (!groupingKey) continue;
      taxableItems.push({
        taxType: groupingKey.taxType,
        amount: ediRound(Math.abs(values.taxAmount)),
        subType: groupingKey.subType,
        rate: groupingKey.rate,
      });
    }

    const unitValue: EtaUnitValue =
      options.currencyName !== options.companyCurrencyName
        ? {
            currencySold: options.currencyName,
            amountEGP: priceUnit,
            currencyExchangeRate: ediRound(options.currencyExchangeRate),
            amountSold: line.priceUnit,
          }
        : { currencySold: options.currencyName, amountEGP: priceUnit };

    const data: EtaInvoiceLineData = {
      description: line.description,
      itemType: line.itemCode.startsWith('EG') ? 'EGS' : 'GS1',
      itemCode: line.itemCode,
      unitType: line.unitType,
      quantity: line.quantity,
      internalCode: line.internalCode,
      valueDifference: 0.0,
      totalTaxableFees: 0.0,
      itemsDiscount: 0.0,
      unitValue,
      discount: { rate: line.discount ?? 0, amount: discountAmount },
      taxableItems,
      salesTotal: priceSubtotalBeforeDiscount,
      netTotal: ediRound(taxDetails.totalExcluded + taxDetails.deltaTotalExcluded),
      total: ediRound(taxDetails.totalIncluded),
    };
    if (options.isExport) {
      const quantity = convertUomQuantity(line.quantity, line.lineUom, line.productUom);
      const weightQuantity = line.productType !== 'consu' ? 0.01 : line.productWeight * quantity;
      lines.push({
        ...data,
        weightUnitType: etaWeightUnitType(options.weightUom),
        weightQuantity: ediRound(weightQuantity),
      });
    } else {
      lines.push(data);
    }

    discountTotal += discountAmount;
    totalPriceSubtotalBeforeDiscount += priceSubtotalBeforeDiscount;
  }

  return { lines, totals: { discountTotal, totalPriceSubtotalBeforeDiscount } };
}

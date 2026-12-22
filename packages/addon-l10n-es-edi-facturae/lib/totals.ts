// Invoice line values and tax totals for the Facturae payload.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py (Odoo 20
// @ 67611077d3ee): _get_tax_node_from_tax_data :286-302, _prepare_inv_line
// :324-390 and the tax aggregation and totals of export_facturae :471-517.
// The Odoo tax engine (base-line aggregation) stays in the caller: these
// functions take the aggregated tax values as plain numbers.

import { floatCompare, floatRound } from '@odoo/pkg-currency/float-round';

import { FacturaeError } from './errors';
import { pythonFixed } from './python-round';

/** The tax fields the Facturae nodes read. */
export interface TaxRecordRef {
  readonly amount: number;
  readonly taxType?: string | null;
}

/** One aggregated tax value, with Odoo's rounded and raw amounts. */
export interface TaxNodeInput {
  readonly taxRecord: TaxRecordRef;
  readonly baseAmountCurrency?: number;
  readonly baseAmount?: number;
  readonly taxAmountCurrency?: number;
  readonly taxAmount?: number;
  readonly rawBaseAmountCurrency?: number;
  readonly rawBaseAmount?: number;
  readonly rawTaxAmountCurrency?: number;
  readonly rawTaxAmount?: number;
}

/** One <Tax> node. */
export interface TaxNode {
  readonly taxRecord: TaxRecordRef;
  readonly TaxRate: string;
  readonly TaxableBase: { readonly TotalAmount: number; readonly EquivalentInEuros: number };
  readonly TaxAmount: { readonly TotalAmount: number; readonly EquivalentInEuros: number };
}

/** The currency roundings and the rounded/raw choice of the node. */
export interface TaxNodeOptions {
  readonly round?: boolean;
  readonly currencyRounding: number;
  readonly companyCurrencyRounding: number;
}

type AmountField = 'baseAmountCurrency' | 'baseAmount' | 'taxAmountCurrency' | 'taxAmount';

type RawAmountField =
  | 'rawBaseAmountCurrency'
  | 'rawBaseAmount'
  | 'rawTaxAmountCurrency'
  | 'rawTaxAmount';

function pickAmount(values: TaxNodeInput, round: boolean, field: AmountField): number {
  const rawField = `raw${field[0]?.toUpperCase()}${field.slice(1)}` as RawAmountField;
  const value = round ? values[field] : values[rawField];
  if (value === undefined) {
    throw new FacturaeError(`Missing ${round ? field : rawField} on the Facturae tax data.`);
  }
  return value;
}

/**
 * _l10n_es_edi_facturae_get_tax_node_from_tax_data (account_move.py:286-302):
 * one <Tax> value. The rate is |tax.amount| at three decimals, the base and
 * amount are rounded to the invoice and company currency, and a negative tax
 * amount is flipped to positive (the refund multiplier handles the sign in the
 * template).
 */
export function getTaxNodeFromTaxData(values: TaxNodeInput, options: TaxNodeOptions): TaxNode {
  const tax = values.taxRecord;
  const round = options.round ?? false;
  const taxSign = tax.amount < 0 ? -1 : 1;
  return {
    taxRecord: tax,
    TaxRate: pythonFixed(Math.abs(tax.amount), 3),
    TaxableBase: {
      TotalAmount: floatRound(pickAmount(values, round, 'baseAmountCurrency'), {
        precisionRounding: options.currencyRounding,
      }),
      EquivalentInEuros: floatRound(pickAmount(values, round, 'baseAmount'), {
        precisionRounding: options.companyCurrencyRounding,
      }),
    },
    TaxAmount: {
      TotalAmount: floatRound(taxSign * pickAmount(values, round, 'taxAmountCurrency'), {
        precisionRounding: options.currencyRounding,
      }),
      EquivalentInEuros: floatRound(taxSign * pickAmount(values, round, 'taxAmount'), {
        precisionRounding: options.companyCurrencyRounding,
      }),
    },
  };
}

/** A <Discount> of the line <DiscountsAndRebates>. */
export interface FacturaeDiscount {
  readonly DiscountReason: string;
  readonly DiscountRate: string;
  readonly DiscountAmount: number;
}

/** A <Charge> of the line <Charges>. */
export interface FacturaeCharge {
  readonly ChargeReason: string;
  readonly ChargeRate: string;
  readonly ChargeAmount: number;
}

/** Everything _l10n_es_edi_facturae_prepare_inv_line reads from a base line. */
export interface InvoiceLineInput {
  readonly ref?: string | null;
  readonly label: string;
  readonly quantity: number;
  readonly priceUnit: number;
  readonly discount: number;
  readonly uomCode?: string | null;
  /** sale line order client_order_ref, when the line comes from a sale order. */
  readonly saleOrderClientOrderRef?: string | null;
  /** fields.Date.context_today: the invoice's FileDate. */
  readonly fileDate: string;
  readonly rawTotalExcludedCurrency: number;
  readonly aggregatedValues: readonly TaxNodeInput[];
  readonly currencyRounding: number;
  readonly companyCurrencyRounding: number;
}

/** The <InvoiceLine> values. */
export interface InvoiceLineValues {
  readonly ReceiverTransactionReference: string | null;
  readonly FileReference: string | null;
  readonly ReceiverContractReference: string | null;
  readonly FileDate: string;
  readonly ItemDescription: string;
  readonly Quantity: number;
  readonly UnitOfMeasure: string | null;
  readonly DiscountsAndRebates: FacturaeDiscount[];
  readonly Charges: FacturaeCharge[];
  readonly GrossAmount: number;
  readonly TotalCost: number;
  readonly UnitPriceWithoutTax: number;
  readonly TaxesOutputs: TaxNode[];
  readonly TaxesWithheld: TaxNode[];
}

/**
 * _l10n_es_edi_facturae_prepare_inv_line (account_move.py:324-390): the
 * invoice line values. TotalCost backs out the line discount, a positive
 * difference to GrossAmount is a discount and a negative one a charge, and
 * the tax nodes split into outputs (rate >= 0) and withheld (rate < 0).
 */
export function prepareInvoiceLine(input: InvoiceLineInput): InvoiceLineValues {
  const invoiceRef = input.ref ? input.ref.slice(0, 20) : null;
  const receiverTransactionReference = input.saleOrderClientOrderRef
    ? input.saleOrderClientOrderRef.slice(0, 20)
    : invoiceRef;
  const grossAmount = floatRound(input.rawTotalExcludedCurrency, { precisionDigits: 8 });
  const rawTotalCost =
    input.discount === 100
      ? input.priceUnit * input.quantity
      : input.rawTotalExcludedCurrency / (1 - input.discount / 100);
  const totalCost = floatRound(rawTotalCost, { precisionDigits: 8 });
  const unitPriceWithoutTax = input.quantity
    ? floatRound(rawTotalCost / input.quantity, { precisionDigits: 8 })
    : 0;

  const discountsAndRebates: FacturaeDiscount[] = [];
  const charges: FacturaeCharge[] = [];
  const discountAmount = totalCost - grossAmount;
  if (floatCompare(discountAmount, 0, { precisionDigits: 8 }) > 0) {
    discountsAndRebates.push({
      DiscountReason: '/',
      DiscountRate: pythonFixed(input.discount, 2),
      DiscountAmount: discountAmount,
    });
  }
  if (floatCompare(discountAmount, 0, { precisionDigits: 8 }) < 0) {
    charges.push({
      ChargeReason: '/',
      ChargeRate: pythonFixed(-input.discount, 2),
      ChargeAmount: -discountAmount,
    });
  }

  const nodeOptions: TaxNodeOptions = {
    round: false,
    currencyRounding: input.currencyRounding,
    companyCurrencyRounding: input.companyCurrencyRounding,
  };
  return {
    ReceiverTransactionReference: receiverTransactionReference,
    FileReference: invoiceRef,
    ReceiverContractReference: invoiceRef,
    FileDate: input.fileDate,
    ItemDescription: input.label,
    Quantity: input.quantity,
    UnitOfMeasure: input.uomCode ?? null,
    DiscountsAndRebates: discountsAndRebates,
    Charges: charges,
    GrossAmount: grossAmount,
    TotalCost: totalCost,
    UnitPriceWithoutTax: unitPriceWithoutTax,
    TaxesOutputs: input.aggregatedValues
      .filter((values) => values.taxRecord.amount >= 0)
      .map((values) => getTaxNodeFromTaxData(values, nodeOptions)),
    TaxesWithheld: input.aggregatedValues
      .filter((values) => values.taxRecord.amount < 0)
      .map((values) => getTaxNodeFromTaxData(values, nodeOptions)),
  };
}

/**
 * TotalGrossAmount (account_move.py:481): the running sum of each line
 * GrossAmount, in line order like Odoo's +=.
 */
export function sumInvoiceLineGrossAmounts(
  lines: readonly { readonly GrossAmount: number }[],
): number {
  let total = 0;
  for (const line of lines) total += line.GrossAmount;
  return total;
}

/** The totals that derive from the gross amount. */
export interface GrossAmountTotalsInput {
  readonly totalGrossAmount: number;
  readonly totalGeneralDiscounts: number;
  readonly totalGeneralSurcharges: number;
}

/**
 * TotalGrossAmountBeforeTaxes (account_move.py:513-517): gross amount minus
 * general discounts plus general surcharges.
 */
export function getTotalGrossAmountBeforeTaxes(input: GrossAmountTotalsInput): number {
  return input.totalGrossAmount - input.totalGeneralDiscounts + input.totalGeneralSurcharges;
}

// Pure ports of Odoo 20 purchase_stock stock.move bill and quotation value
// sources.
// Source: odoo-old/addons/purchase_stock/models/stock_move.py
//   _get_value_from_account_move :186-238
//   _get_value_from_bill         :240-252
//   _get_quantity_from_bill      :254-256
//   _get_cost_ratio              :258-260 (identity)
//   _get_value_from_quotation    :262-276
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. Tax amounts come from @odoo/pkg-tax, rounding and UoM
// conversion from @odoo/addon-uom.

import {
  compareProductUnit,
  computeQuantity,
  floatRound,
  type UnitOfMeasure,
} from '@odoo/addon-uom';
import { computeAll, type GroupTaxInput, type TaxInput } from '@odoo/pkg-tax';

export interface ValuationPart {
  readonly value: number;
  readonly quantity: number;
  readonly description?: string;
}

export interface BillLineFacts {
  readonly state: string;
  /** account.move.move_type: 'in_invoice' or 'in_refund' are read. */
  readonly moveType: string;
  readonly priceSubtotal: number;
  readonly taxIds: readonly (TaxInput | GroupTaxInput)[];
  readonly priceUnit: number;
  readonly discount: number;
  readonly quantity: number;
  /** account.move.currency_rate. */
  readonly currencyRate: number;
  /** company currency rounding. */
  readonly companyCurrencyRounding: number;
  /** aml.product_uom_id. */
  readonly productUom: UnitOfMeasure;
}

/**
 * _get_value_from_bill (stock_move.py:240-252): the bill line subtotal, or the
 * total without repartition accounts of its taxes computed on the discounted
 * price, converted from the bill currency to the company currency and rounded.
 */
export function computeValueFromBill(bill: BillLineFacts): number {
  let value = bill.priceSubtotal;
  if (bill.taxIds.length > 0) {
    const { totalVoid } = computeAll({
      priceUnit: bill.priceUnit * (1 - bill.discount / 100),
      quantity: bill.quantity,
      taxes: bill.taxIds,
      precisionRounding: bill.companyCurrencyRounding,
      roundingMethod: 'round_globally',
    });
    value = totalVoid;
  }
  return floatRound(value / bill.currencyRate, {
    precisionRounding: bill.companyCurrencyRounding,
  });
}

/**
 * _get_quantity_from_bill (stock_move.py:254-256): the bill line quantity in
 * the product UoM, rounded UP at the Product Unit precision.
 */
export function computeQuantityFromBill(input: {
  readonly quantity: number;
  readonly billUom: UnitOfMeasure;
  readonly productUom: UnitOfMeasure;
  readonly digits: number;
}): number {
  return computeQuantity(input.billUom, input.quantity, input.productUom, {
    digits: input.digits,
    roundingMethod: 'UP',
  });
}

export interface CandidateMove {
  readonly id: bigint;
  readonly productId: bigint;
  readonly date: Date;
  readonly isIn: boolean;
  readonly isDropship: boolean;
  readonly isOut: boolean;
  /** _get_valued_qty(), resolved by the caller. */
  readonly valuedQty: number;
}

export interface AccountMoveValuationInput {
  /** The valuation already computed by the stock_account implementation. */
  readonly current: ValuationPart;
  readonly hasPurchaseLine: boolean;
  /** purchase_line_id.invoice_lines, posted lines only matter. */
  readonly billLines: readonly BillLineFacts[];
  /** The other moves of the same purchase line. */
  readonly otherCandidateMoves: readonly CandidateMove[];
  readonly self: {
    readonly id: bigint;
    readonly productId: bigint;
    readonly date: Date;
    /** self.uom_id, used for the earlier-moves comparison. */
    readonly uom: UnitOfMeasure;
    /** self.product_id.uom_id, used for the bill quantity conversion. */
    readonly productUom: UnitOfMeasure;
  };
  /** The quantity requested from this source. */
  readonly quantity: number;
  /** product_id.uom_id.name, rendered in the value description. */
  readonly unitName?: string;
  readonly digits: number;
  /** account.move.line ids by bill line index, for the description. */
  readonly billNames?: readonly string[];
  readonly describe?:
    | ((input: {
        readonly value: number;
        readonly quantity: number;
        readonly unitName: string;
        readonly billNames: readonly string[];
      }) => string)
    | null;
}

/**
 * _get_value_from_account_move (stock_move.py:186-238): when the move has a
 * purchase line, the value of its posted bills, minus the quantity already
 * taken by earlier moves, is spread over the quantity requested. Without a
 * positive billed quantity, or when earlier moves already cover it, the
 * existing valuation is kept.
 */
export function computeValueFromAccountMove(input: AccountMoveValuationInput): ValuationPart {
  if (!input.hasPurchaseLine) return input.current;

  let amlQuantity = 0;
  let value = 0;
  for (const bill of input.billLines) {
    if (bill.state !== 'posted') continue;
    if (bill.moveType === 'in_invoice') {
      amlQuantity += computeQuantityFromBill({
        quantity: bill.quantity,
        billUom: bill.productUom,
        productUom: input.self.productUom,
        digits: input.digits,
      });
      value += computeValueFromBill(bill);
    } else if (bill.moveType === 'in_refund') {
      amlQuantity -= computeQuantityFromBill({
        quantity: bill.quantity,
        billUom: bill.productUom,
        productUom: input.self.productUom,
        digits: input.digits,
      });
      value -= computeValueFromBill(bill);
    }
  }
  if (amlQuantity <= 0) return input.current;

  let otherCandidatesQty = 0;
  for (const move of input.otherCandidateMoves) {
    if (move.id === input.self.id) continue;
    if (move.productId !== input.self.productId) continue;
    if (
      move.date.getTime() > input.self.date.getTime() ||
      (move.date.getTime() === input.self.date.getTime() && move.id > input.self.id)
    ) {
      continue;
    }
    if (move.isIn || move.isDropship) otherCandidatesQty += move.valuedQty;
    else if (move.isOut) otherCandidatesQty -= -move.valuedQty;
  }

  if (compareProductUnit(amlQuantity, otherCandidatesQty, input.digits) <= 0) {
    return input.current;
  }

  value = value * ((amlQuantity - otherCandidatesQty) / amlQuantity);
  amlQuantity -= otherCandidatesQty;

  const quantity = input.quantity;
  let result: ValuationPart;
  if (quantity >= amlQuantity) {
    result = { ...input.current, quantity: amlQuantity, value };
  } else {
    result = { ...input.current, quantity, value: (quantity * value) / amlQuantity };
  }
  if (input.describe) {
    return {
      ...result,
      description: input.describe({
        value: result.value,
        quantity: amlQuantity,
        unitName: input.unitName ?? '',
        billNames: input.billNames ?? [],
      }),
    };
  }
  return result;
}

export interface QuotationValuationInput {
  readonly hasPurchaseLine: boolean;
  /** The quantity requested from this source. */
  readonly quantity: number;
  /** purchase_line_id._get_stock_move_price_unit(self.date). */
  readonly priceUnit: number;
  /** move.uom_id. */
  readonly moveUom: UnitOfMeasure;
  /** product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** move.quantity. */
  readonly movedQuantity: number;
  readonly digits: number;
}

/**
 * _get_value_from_quotation (stock_move.py:262-276): the quotation value is
 * the purchase price times the requested quantity, capped by the moved
 * quantity in the product UoM. _get_cost_ratio is the identity. Without a
 * purchase line the stock_account empty valuation (0, 0) applies.
 */
export function computeValueFromQuotation(input: QuotationValuationInput): ValuationPart {
  if (!input.hasPurchaseLine) return { value: 0, quantity: 0 };
  const quantity = Math.min(
    input.quantity,
    computeQuantity(input.moveUom, input.movedQuantity, input.productUom, {
      digits: input.digits,
      roundingMethod: 'UP',
    }),
  );
  return { value: input.priceUnit * quantity, quantity };
}

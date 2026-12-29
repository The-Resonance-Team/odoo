// Pure port of the line item payload of payment_paypal
// (payment_transaction.py:226-282, Odoo 20 @ 67611077d3ee).
import { checkBarcodeEncoding } from '@odoo/addon-barcodes';
import { compareCurrencyAmounts, roundCurrency } from '@odoo/pkg-currency';

import { floatRepr, pythonFloatStr } from './float';
import { codePointLength, truncateCodePoints } from './text';

export interface PaypalCurrency {
  readonly name: string;
  /** `res.currency.decimal_places`. */
  readonly decimalPlaces: number;
  /** `res.currency.rounding`. */
  readonly rounding: number;
}

export interface PaypalLineItem {
  readonly name: string;
  readonly description: string;
  readonly quantity: number;
  readonly total: number;
  readonly sku?: string | null;
  readonly barcode?: string | null;
  readonly url?: string | null;
  readonly imageUrl?: string | null;
}

export type PaypalLineItems = Readonly<Record<string, PaypalLineItem>>;

export interface PaypalAmountPayload {
  currency_code: string;
  value: string;
  breakdown?: { item_total: { currency_code: string; value: string } };
}

export interface PaypalItemPayload {
  name: string;
  description: string;
  quantity: string;
  unit_amount: { currency_code: string; value: string };
  sku?: string;
  upc?: { type: 'UPC-A'; code: string };
  url?: string;
  image_url?: string;
}

export interface PaypalLineItemsPayload {
  amount: PaypalAmountPayload;
  items?: PaypalItemPayload[];
}

/**
 * `_paypal_prepare_line_items_payload`: items are sent only when every line is
 * positive, named and adds up to the transaction amount; otherwise only the
 * amount is sent. Fractional or non-adding quantities fall back to one unit at
 * the line total.
 */
export function prepareLineItemsPayload(input: {
  readonly currency: PaypalCurrency;
  readonly amount: number;
  readonly lineItems: PaypalLineItems;
}): PaypalLineItemsPayload {
  const { currency, amount } = input;
  const lineItems = Object.values(input.lineItems);
  const amountVals: PaypalAmountPayload = {
    currency_code: currency.name,
    value: pythonFloatStr(amount),
  };

  const totalAmount = lineItems.reduce((total, lineItem) => total + lineItem.total, 0);
  const hasDiscounts = lineItems.some((lineItem) => lineItem.total < 0);
  const hasNamelessItems = lineItems.some((lineItem) => !lineItem.name);
  const isPartialPayment = compareCurrencyAmounts(totalAmount, amount, currency.rounding) !== 0;
  if (hasDiscounts || hasNamelessItems || isPartialPayment) return { amount: amountVals };

  const items: PaypalItemPayload[] = [];
  for (const lineItem of lineItems) {
    let quantity = lineItem.quantity;
    let unitAmount = quantity ? roundCurrency(lineItem.total / quantity, currency.rounding) : 0;
    if (
      quantity < 1 ||
      quantity !== Math.trunc(quantity) ||
      compareCurrencyAmounts(unitAmount * quantity, lineItem.total, currency.rounding) !== 0
    ) {
      quantity = 1;
      unitAmount = lineItem.total;
    }
    const item: PaypalItemPayload = {
      name: truncateCodePoints(lineItem.name, 3000),
      description: truncateCodePoints(lineItem.description, 4000),
      quantity: String(Math.trunc(quantity)),
      unit_amount: {
        currency_code: currency.name,
        value: floatRepr(unitAmount, currency.decimalPlaces),
      },
    };
    if (lineItem.sku) item.sku = truncateCodePoints(lineItem.sku, 127);
    if (lineItem.barcode && checkBarcodeEncoding(lineItem.barcode, 'upca')) {
      item.upc = { type: 'UPC-A', code: lineItem.barcode };
    }
    if (lineItem.url && codePointLength(lineItem.url) <= 2048) item.url = lineItem.url;
    if (
      lineItem.imageUrl &&
      lineItem.imageUrl.startsWith('https://') &&
      codePointLength(lineItem.imageUrl) <= 2048 &&
      /\.(jpg|jpeg|png|gif)$/i.test(lineItem.imageUrl)
    ) {
      item.image_url = lineItem.imageUrl;
    }
    items.push(item);
  }

  if (items.length === 0) return { amount: amountVals };
  amountVals.breakdown = { item_total: { ...amountVals } };
  return { amount: amountVals, items };
}

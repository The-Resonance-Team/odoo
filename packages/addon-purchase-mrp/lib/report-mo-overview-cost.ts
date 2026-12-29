// Pure ports of the Odoo 20 purchase_mrp MO overview cost helpers.
// Source: odoo-old/addons/purchase_mrp/report/mrp_report_mo_overview.py:56-97.
// Currencies and taxes are plain values; conversion is a caller-supplied seam.

import { computeAll, type GroupTaxInput, type TaxInput } from '@odoo/pkg-tax';
import { computeQuantity, floatRound, type UnitOfMeasure } from '@odoo/addon-uom';

export interface SellerResupplyInfo {
  /** sellerinfo.uom_id. */
  readonly uom: UnitOfMeasure;
  readonly price: number;
  readonly delay: number;
  readonly currencyId: bigint;
}

export interface SellerResupplyData {
  readonly delay: number;
  readonly cost: number;
  readonly currencyId: bigint;
}

export interface SellerResupplyInput {
  readonly sellerInfo: SellerResupplyInfo;
  /** The supply quantity, in uom. */
  readonly quantity: number;
  readonly rulesDelay: number;
  readonly uom: UnitOfMeasure;
  readonly productUnitDigits: number;
}

/**
 * _get_seller_resupply_data (mrp_report_mo_overview.py:64-69): the seller
 * delay plus the rules delay, and the seller price times the quantity in the
 * seller UoM.
 */
export function computeSellerResupplyData(input: SellerResupplyInput): SellerResupplyData {
  return {
    delay: input.sellerInfo.delay + input.rulesDelay,
    cost:
      input.sellerInfo.price *
      computeQuantity(input.uom, input.quantity, input.sellerInfo.uom, {
        digits: input.productUnitDigits,
      }),
    currencyId: input.sellerInfo.currencyId,
  };
}

/**
 * The guard of _get_resupply_data (mrp_report_mo_overview.py:56-62): a buy
 * rule exists, the product has sellers and a seller was selected.
 */
export function shouldUseSellerResupply(
  rules: readonly { readonly action: string }[],
  hasSellerIds: boolean,
  hasSellerInfo: boolean,
): boolean {
  return hasSellerIds && hasSellerInfo && rules.some((rule) => rule.action === 'buy');
}

export interface DocInDoneInput {
  /** doc_in._name. */
  readonly docName: string;
  /** purchase.order.state. */
  readonly state: string;
  /** purchase.order.order_line.move_ids.state. */
  readonly moveStates: readonly string[];
  /** super()._is_doc_in_done(doc_in). */
  readonly baseIsDone: boolean;
}

/**
 * _is_doc_in_done (mrp_report_mo_overview.py:71-74): a purchase order is done
 * when confirmed and all its line moves are done or cancelled.
 */
export function isDocInDone(input: DocInDoneInput): boolean {
  if (input.docName === 'purchase.order') {
    return (
      input.state === 'purchase' &&
      input.moveStates.every((state) => state === 'done' || state === 'cancel')
    );
  }
  return input.baseIsDone;
}

/**
 * _get_origin (mrp_report_mo_overview.py:76-79): a move linked to a purchase
 * line originates from its order. Returns null when Odoo uses super()'s
 * origin, which is the caller's to resolve.
 */
export function selectPurchaseOrigin(purchaseOrderId: bigint | null): bigint | null {
  return purchaseOrderId;
}

export interface PoPriceInput {
  /** purchase.order.line.price_unit. */
  readonly priceUnit: number;
  readonly quantity: number;
  /** purchase.order.line.tax_ids. */
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** purchase.order.currency_id.rounding. */
  readonly currencyRounding: number;
}

/**
 * _calculate_po_price (mrp_report_mo_overview.py:89-97): the untaxed total of
 * the line at the given quantity, taxes rounded globally.
 */
export function computePoPrice(input: PoPriceInput): number {
  return computeAll({
    priceUnit: input.priceUnit,
    quantity: input.quantity,
    taxes: input.taxes,
    precisionRounding: input.currencyRounding,
    roundingMethod: 'round_globally',
  }).totalVoid;
}

export interface MoCostPurchaseLine {
  /** purchase.order.line.uom_id. */
  readonly uom: UnitOfMeasure;
  readonly currencyId: bigint;
  readonly priceUnit: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** purchase.order.currency_id.rounding. */
  readonly orderCurrencyRounding: number;
}

export interface ReplenishmentMoCostInput {
  /** move_in.purchase_line_id, or null. */
  readonly purchaseLine: MoCostPurchaseLine | null;
  /** move_in.company_id or env.company. */
  readonly companyId: bigint;
  readonly quantity: number;
  /** The quantity's UoM. */
  readonly uom: UnitOfMeasure;
  /** The target currency and its rounding. */
  readonly currencyId: bigint;
  readonly currencyRounding: number;
  /** res.currency._convert(amount, from, company, to). */
  readonly convertCurrency: (
    amount: number,
    fromCurrencyId: bigint,
    toCurrencyId: bigint,
    companyId: bigint,
  ) => number;
  /** super()._get_replenishment_mo_cost(...). */
  readonly baseCost: number;
  readonly productUnitDigits: number;
}

/**
 * _get_replenishment_mo_cost (mrp_report_mo_overview.py:81-87): an incoming
 * move with a purchase line is valued from the PO price at the received
 * quantity, converted to the target currency and rounded. Other moves keep
 * super()'s cost.
 */
export function computeReplenishmentMoCost(input: ReplenishmentMoCostInput): number {
  if (input.purchaseLine === null) return input.baseCost;
  const price = computePoPrice({
    priceUnit: input.purchaseLine.priceUnit,
    quantity: computeQuantity(input.uom, input.quantity, input.purchaseLine.uom, {
      digits: input.productUnitDigits,
    }),
    taxes: input.purchaseLine.taxes,
    currencyRounding: input.purchaseLine.orderCurrencyRounding,
  });
  const converted = input.convertCurrency(
    price,
    input.purchaseLine.currencyId,
    input.currencyId,
    input.companyId,
  );
  return floatRound(converted, { precisionRounding: input.currencyRounding });
}

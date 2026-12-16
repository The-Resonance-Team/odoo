// Pure ports of Odoo 20 purchase_stock stock.rule procurement merging and
// purchase order preparation.
// Source: odoo-old/addons/purchase_stock/models/stock_rule.py
//   _get_procurements_to_merge_groupby :210-219
//   _merge_procurements             :231-264
//   _update_purchase_order_line    :266-291
//   _prepare_purchase_order        :293-323 (purchase date)
//   _make_po_get_domain            :325-359 (date ranges)
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. UoM conversion comes from @odoo/addon-uom.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

export interface MergeableProcurement {
  readonly productId: bigint;
  readonly uomId: bigint;
  readonly propagateCancel: boolean;
  readonly productDescriptionVariants: string | null;
  readonly orderpointId: bigint | null;
  readonly moveDestIds: readonly bigint[];
}

function mergeKey(procurement: MergeableProcurement): string {
  const orderpoint =
    procurement.orderpointId !== null && procurement.moveDestIds.length === 0
      ? `op:${procurement.orderpointId}`
      : 'op:none';
  return [
    procurement.productId,
    procurement.uomId,
    procurement.propagateCancel,
    procurement.productDescriptionVariants ?? '',
    orderpoint,
  ].join('|');
}

/**
 * _get_procurements_to_merge (stock_rule.py:221-229) with the groupby key of
 * :210-219: procurements are grouped by product, UoM, cancellation propagation,
 * variant description and - when a reordering rule applies without destination
 * moves - that rule. Like itertools.groupby, only consecutive equal keys group.
 */
export function groupProcurementsToMerge<T extends MergeableProcurement>(
  procurements: readonly T[],
): T[][] {
  const groups: T[][] = [];
  let currentKey: string | null = null;
  for (const procurement of procurements) {
    const key = mergeKey(procurement);
    if (key !== currentKey) {
      groups.push([]);
      currentKey = key;
    }
    groups[groups.length - 1].push(procurement);
  }
  return groups;
}

export interface MergeableValues {
  readonly productId: bigint;
  readonly productQty: number;
  readonly uomId: bigint;
  readonly locationId: bigint;
  readonly name: string;
  readonly origin: string | null;
  readonly companyId: bigint;
  readonly moveDestIds: readonly bigint[];
  readonly orderpointId: bigint | null;
}

export interface MergedProcurement {
  readonly productId: bigint;
  readonly productQty: number;
  readonly uomId: bigint;
  readonly locationId: bigint;
  readonly name: string;
  readonly origin: string | null;
  readonly companyId: bigint;
  readonly moveDestIds: readonly bigint[];
  readonly orderpointId: bigint | null;
}

/**
 * _merge_procurements (stock_rule.py:231-264): one procurement per group sums
 * the quantities, unions the destination moves and keeps the first reordering
 * rule. The other fields come from the last procurement of the group, as in
 * Odoo's leaked loop variable.
 */
export function mergeProcurements(
  groups: readonly (readonly MergeableValues[])[],
): MergedProcurement[] {
  return groups.map((group) => {
    let quantity = 0;
    const moveDestIds: bigint[] = [];
    let orderpointId: bigint | null = null;
    for (const procurement of group) {
      for (const moveId of procurement.moveDestIds) {
        if (!moveDestIds.includes(moveId)) moveDestIds.push(moveId);
      }
      if (orderpointId === null && procurement.orderpointId !== null) {
        orderpointId = procurement.orderpointId;
      }
      quantity += procurement.productQty;
    }
    const last = group[group.length - 1];
    return {
      productId: last.productId,
      productQty: quantity,
      uomId: last.uomId,
      locationId: last.locationId,
      name: last.name,
      origin: last.origin,
      companyId: last.companyId,
      moveDestIds,
      orderpointId,
    };
  });
}

export interface SellerUomInfo {
  readonly price: number;
  readonly uom: UnitOfMeasure;
  readonly currencyId: bigint | null;
}

export interface UpdatePoLineInput {
  /** product_id. */
  readonly productId: bigint;
  /** Procurement quantity in product_uom. */
  readonly productQty: number;
  readonly productUom: UnitOfMeasure;
  readonly lineUom: UnitOfMeasure;
  readonly lineProductQty: number;
  readonly linePriceUnit: number;
  /** product_id._select_seller(...); null when no vendor pricelist matches. */
  readonly sellerInfo: SellerUomInfo | null;
  readonly orderCurrencyId: bigint | null;
  readonly forceUom: boolean;
  readonly moveDestIds: readonly bigint[];
  readonly orderpointId: bigint | null;
  readonly digits: number;
  /** account.tax._fix_tax_included_price_company(...); identity when absent. */
  readonly fixTaxIncludedPrice?: ((price: number) => number) | null;
  /** seller currency._convert(...); identity when absent. */
  readonly convertCurrency?: ((price: number) => number) | null;
}

export interface UpdatePoLineValues {
  readonly productQty: number;
  readonly priceUnit: number;
  readonly moveDestIds: readonly bigint[];
  readonly uomId?: bigint;
  readonly orderpointId?: bigint;
}

/**
 * _update_purchase_order_line (stock_rule.py:266-291): the procurement quantity
 * is converted to the line UoM and added to the line; the price comes from the
 * seller (tax-fixed and currency-converted) or keeps the line price; the
 * seller UoM replaces the line UoM unless the UoM is forced; destination moves
 * and the reordering rule are copied.
 */
export function updatePurchaseOrderLineValues(input: UpdatePoLineInput): UpdatePoLineValues {
  const procurementUomPoQty = computeQuantity(input.productUom, input.productQty, input.lineUom, {
    digits: input.digits,
    roundingMethod: 'HALF-UP',
  });
  const seller = input.sellerInfo;
  let priceUnit = seller
    ? (input.fixTaxIncludedPrice ?? ((price: number) => price))(seller.price)
    : input.linePriceUnit;
  if (
    priceUnit &&
    seller &&
    input.orderCurrencyId !== null &&
    seller.currencyId !== input.orderCurrencyId
  ) {
    priceUnit = (input.convertCurrency ?? ((price: number) => price))(priceUnit);
  }
  const values: {
    productQty: number;
    priceUnit: number;
    moveDestIds: readonly bigint[];
    uomId?: bigint;
    orderpointId?: bigint;
  } = {
    productQty: input.lineProductQty + procurementUomPoQty,
    priceUnit,
    moveDestIds: input.moveDestIds,
  };
  if (seller && seller.uom.id !== input.lineUom.id && !input.forceUom) {
    values.productQty = computeQuantity(input.lineUom, values.productQty, seller.uom, {
      digits: input.digits,
      roundingMethod: 'HALF-UP',
    });
    values.uomId = seller.uom.id;
  }
  if (input.orderpointId !== null) values.orderpointId = input.orderpointId;
  return values;
}

/**
 * _prepare_purchase_order (stock_rule.py:293-300): the order date is the
 * earliest line date - the planned date minus the supplier delay - or the
 * explicit order date.
 */
export function computePurchaseOrderDate(
  values: readonly {
    readonly dateOrder: Date | null;
    readonly datePlanned: Date;
    readonly supplierDelayDays: number;
  }[],
): Date {
  return values
    .map(
      (value) =>
        value.dateOrder ??
        new Date(value.datePlanned.getTime() - value.supplierDelayDays * 24 * 60 * 60 * 1000),
    )
    .reduce((earliest, date) => (date.getTime() < earliest.getTime() ? date : earliest));
}

export interface PoDateRangeInput {
  /** partner_id.group_rfq. */
  readonly groupRfq: string;
  /** partner_id.group_on. */
  readonly groupOn: string;
  readonly pickingTypeCode: string;
  readonly datePlanned: Date;
}

/**
 * _make_po_get_domain (stock_rule.py:325-359), date part: with the default
 * grouping there is no date restriction; a daily grouping keeps the planned
 * day; a weekly grouping keeps Sunday-Saturday around the date (Odoo
 * subtracts isoweekday from the date), or the week containing the partner's
 * fixed weekday. The dropship condition only guards the reference ids, not
 * these dates. Returns null for Odoo's absent date conditions.
 */
export function computePoDateRange(input: PoDateRangeInput): { start: Date; end: Date } | null {
  const date = input.datePlanned;
  const dayStart = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0),
  );
  const dayEnd = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
  );
  if (input.groupRfq === 'default') return null;
  if (input.groupRfq === 'day') return { start: dayStart, end: dayEnd };
  if (input.groupRfq !== 'week') return null;
  const isoWeekday = ((date.getUTCDay() + 6) % 7) + 1;
  if (input.groupOn === 'default') {
    return {
      start: new Date(dayStart.getTime() - isoWeekday * 24 * 60 * 60 * 1000),
      end: new Date(dayEnd.getTime() + (6 - isoWeekday) * 24 * 60 * 60 * 1000),
    };
  }
  const deltaDays = (7 + Number.parseInt(input.groupOn, 10) - isoWeekday) % 7;
  const shiftedStart = new Date(dayStart.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  const shiftedEnd = new Date(dayEnd.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  return { start: shiftedStart, end: shiftedEnd };
}

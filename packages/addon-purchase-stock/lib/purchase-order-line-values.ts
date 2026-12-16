// Pure ports of Odoo 20 purchase_stock purchase.order.line value preparation.
// Source: odoo-old/addons/purchase_stock/models/purchase_order_line.py
//   _check_orderpoint_picking_type :302-307
//   _prepare_account_move_line    :354-369
//   _prepare_purchase_order_line_from_procurement :371-401 (date shift)
//   _find_candidate               :418-451
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. Tax amounts come from @odoo/pkg-tax.

import { computeAll, type GroupTaxInput, type TaxInput } from '@odoo/pkg-tax';

export interface OrderpointPickingTypeInput {
  /** order.picking_type_id.warehouse_id.view_location_id.parent_path. */
  readonly warehouseViewLocationParentPath: string | null;
  /** move_dest_ids.location_id or orderpoint_id.location_id parent_path. */
  readonly destinationLocationParentPath: string | null;
  /** That destination location's warehouse_id. */
  readonly destinationWarehouseId: bigint | null;
}

/**
 * _check_orderpoint_picking_type (purchase_order_line.py:302-307): the
 * warehouse of the operation type must contain the location of the reordering
 * rule. Odoo raises a UserError; this returns false when the paths conflict.
 */
export function checkOrderpointPickingType(input: OrderpointPickingTypeInput): boolean {
  if (!input.warehouseViewLocationParentPath || !input.destinationLocationParentPath) return true;
  if (!input.destinationWarehouseId) return true;
  return input.destinationLocationParentPath.includes(input.warehouseViewLocationParentPath);
}

export interface AccountMoveLineBalanceInput {
  /** Whether the prepared values already carry a balance. */
  readonly hasBalance: boolean;
  readonly currentBalance: number;
  /** price_unit_discounted. */
  readonly priceUnitDiscounted: number;
  readonly qtyToInvoice: number;
  readonly taxIds: readonly (TaxInput | GroupTaxInput)[];
  readonly currencyRounding: number;
  /** currency_id._convert(amount, company currency, round=False); identity when absent. */
  readonly convertToCompanyCurrency?: ((amount: number) => number) | null;
}

/**
 * _prepare_account_move_line (purchase_order_line.py:354-369): when the bill
 * line has no balance yet, it is the untaxed total of the discounted price for
 * the quantity to invoice, converted to the company currency without rounding.
 * Odoo computes the taxes with round=False and round_base=False; pkg-tax
 * rounds the per-line amounts, which is a recorded gap.
 */
export function computeAccountMoveLineBalance(input: AccountMoveLineBalanceInput): number {
  if (input.hasBalance) return input.currentBalance;
  const { totalExcluded } = computeAll({
    priceUnit: input.priceUnitDiscounted,
    quantity: input.qtyToInvoice,
    taxes: input.taxIds,
    precisionRounding: input.currencyRounding,
    roundingMethod: 'round_per_line',
  });
  return input.convertToCompanyCurrency
    ? input.convertToCompanyCurrency(totalExcluded)
    : totalExcluded;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

// Python datetime.isoweekday(): Monday is 1 and Sunday is 7.
function isoWeekday(date: Date): number {
  return ((date.getUTCDay() + 6) % 7) + 1;
}

export interface GroupRfqInput {
  /** partner_id.group_rfq. */
  readonly groupRfq: string;
  /** partner_id.group_on, a day number as text or 'default'. */
  readonly groupOn: string;
  readonly datePlanned: Date;
  /** order.date_planned before the adjustment. */
  readonly orderDatePlanned: Date | null;
  readonly dateOrder: Date;
}

export interface GroupRfqResult {
  readonly datePlanned: Date;
  readonly dateOrder: Date;
  readonly deltaDays: number;
}

/**
 * _prepare_purchase_order_line_from_procurement (purchase_order_line.py:371-401),
 * week grouping: a partner grouping by week on a fixed weekday pushes the
 * planned date to that weekday and shifts the order date by the same number of
 * days when the order planned date is empty or after the shifted date.
 */
export function adjustDatePlannedForGroupRfq(input: GroupRfqInput): GroupRfqResult {
  if (input.groupRfq !== 'week' || input.groupOn === 'default') {
    return { datePlanned: input.datePlanned, dateOrder: input.dateOrder, deltaDays: 0 };
  }
  const deltaDays = (7 + Number.parseInt(input.groupOn, 10) - isoWeekday(input.datePlanned)) % 7;
  const datePlanned = addDays(input.datePlanned, deltaDays);
  const dateOrder =
    !input.orderDatePlanned || input.orderDatePlanned.getTime() >= datePlanned.getTime()
      ? addDays(input.dateOrder, deltaDays)
      : input.dateOrder;
  return { datePlanned, dateOrder, deltaDays };
}

export interface CandidateLine {
  readonly id: bigint;
  readonly propagateCancel: boolean;
  readonly orderpointId: bigint | null;
  readonly uomId: bigint;
  readonly label: string;
  readonly name: string;
}

export interface CandidateValues {
  readonly propagateCancel: boolean;
  readonly orderpointId: bigint | null;
  readonly moveDestIds: readonly bigint[];
  readonly forceUom: boolean;
  readonly productUomId: bigint;
  readonly productDescriptionVariants?: string | null;
}

export interface CandidateProduct {
  /** product_id.display_name in the purchase partner's language. */
  readonly displayName: string;
  /** product_id.description_purchase in the purchase partner's language. */
  readonly descriptionPurchase: string;
  /** product_id.name in the purchase partner's language. */
  readonly nameInPartnerLang: string;
  /** product_id.with_user(SUPERUSER_ID).name. */
  readonly superUserName: string;
}

/**
 * _find_candidate (purchase_order_line.py:418-451): the line a procurement can
 * merge into. It must share the propagate-cancel flag, the UoM when the UoM is
 * forced, and - when a reordering rule is given with no destination moves and
 * no temporary manual rule - the rule or no rule. A variant description also
 * selects on the line label or name. Among matches, the lowest reordering rule
 * (empty first) wins. Returns null instead of Odoo's empty recordset.
 */
export function selectCandidateLine(
  lines: readonly CandidateLine[],
  values: CandidateValues,
  product: CandidateProduct,
  hasTempManualOrderpoint: boolean,
): CandidateLine | null {
  const restrictOrderpoint =
    values.orderpointId !== null && values.moveDestIds.length === 0 && !hasTempManualOrderpoint;
  let matches = lines.filter(
    (line) =>
      line.propagateCancel === values.propagateCancel &&
      (!restrictOrderpoint ||
        line.orderpointId === values.orderpointId ||
        line.orderpointId === null) &&
      (!values.forceUom || line.uomId === values.productUomId),
  );
  const description = values.productDescriptionVariants;
  if (matches.length > 0 && description) {
    let name = product.displayName;
    if (product.descriptionPurchase) name += `\n${product.descriptionPurchase}`;
    matches = matches.filter(
      (line) =>
        line.label === `${name}\n${description}` ||
        ((description === product.nameInPartnerLang || description === product.superUserName) &&
          line.name === name),
    );
  }
  const sorted = [...matches].sort((left, right) => {
    const leftKey = left.orderpointId ?? -1n;
    const rightKey = right.orderpointId ?? -1n;
    if (leftKey === rightKey) return 0;
    return leftKey < rightKey ? -1 : 1;
  });
  return sorted[0] ?? null;
}

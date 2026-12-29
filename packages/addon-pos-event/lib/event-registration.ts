// Pure ports of pos_event event.registration extensions.
// Source: odoo-old/addons/pos_event/models/event_registration.py (pinned
// 67611077d3ee)
//   _has_order                  :15-16
//   _compute_registration_status:18-31
//   _populate_creation_vals     :54-63
//   action_view_pos_order       :71-75
//   _load_data_relations        :77-86
// Writes, searches, uuid defaults and xml action lookup stay in the caller.

import { isCurrencyZero } from '@odoo/pkg-currency';
import type { RegistrationStateValue, SaleStatus } from './types';

export function hasEventRegistrationOrder(
  baseHasOrder: boolean,
  posOrderId: number | null | undefined,
): boolean {
  return baseHasOrder || Boolean(posOrderId);
}

export interface PosRegistrationStatusInput {
  readonly posOrderId: number | null;
  readonly orderState: string | null;
  readonly amountTotal: number;
  /** `pos_order_id.currency_id.rounding`. */
  readonly currencyRounding: number;
  /** Current `sale_status` before the compute. */
  readonly saleStatus: SaleStatus | null;
  /** Current `state` before the compute. */
  readonly state: RegistrationStateValue | null;
  /** `super()._has_order()` from the base `event_product` layer. */
  readonly baseHasOrder?: boolean;
}

export interface PosRegistrationStatus {
  readonly saleStatus: SaleStatus | null;
  readonly state: RegistrationStateValue;
}

/**
 * `_compute_registration_status` (:18-31) for one registration: a linked
 * cancelled order cancels the registration, a zero order at the currency
 * rounding makes it free, any other linked order sells it; without an order
 * the `event_product` fallback fills missing values with free/open.
 */
export function computePosRegistrationStatus(
  input: PosRegistrationStatusInput,
): PosRegistrationStatus {
  let saleStatus = input.saleStatus;
  let state = input.state;
  if (input.posOrderId != null) {
    if (input.orderState === 'cancel') {
      state = 'cancel';
    } else if (isCurrencyZero(input.amountTotal, input.currencyRounding)) {
      saleStatus = 'free';
      state = 'open';
    } else {
      saleStatus = 'sold';
      state = 'open';
    }
  }
  if (!hasEventRegistrationOrder(input.baseHasOrder ?? false, input.posOrderId)) {
    saleStatus = saleStatus ?? 'free';
    state = state ?? 'open';
  }
  return { saleStatus, state: state ?? 'open' };
}

export interface PosOrderLinePartnerInfo {
  readonly exists: boolean;
  readonly orderPartnerId: number | null;
}

/**
 * `_populate_creation_vals` (:54-63): for a vals dict with a PoS order line,
 * fill a missing partner from the order when the line exists, then drop
 * falsy identity fields. The browse/exists/order lookup is the caller's.
 */
export function populateRegistrationCreationVals(
  valsList: readonly Readonly<Record<string, unknown>>[],
  posOrderLines: ReadonlyMap<number, PosOrderLinePartnerInfo>,
): Record<string, unknown>[] {
  return valsList.map((source) => {
    const vals: Record<string, unknown> = { ...source };
    if ('pos_order_line_id' in vals) {
      const lineId = Number(vals.pos_order_line_id);
      const line = posOrderLines.get(lineId);
      if (!('partner_id' in vals) && line?.exists && line.orderPartnerId != null) {
        vals.partner_id = line.orderPartnerId;
      }
      for (const field of ['name', 'email', 'phone', 'company_name']) {
        if (field in vals && !vals[field]) {
          delete vals[field];
        }
      }
    }
    return vals;
  });
}

export type RelationValues = Record<string, unknown> & {
  readonly compute?: boolean | string | null;
};

/**
 * `_load_data_relations` (:77-86): forces `compute` to False on the five
 * identity/slot relations so the frontend sends those values.
 */
export function uncomputeRegistrationRelations(
  relations: Readonly<Record<string, RelationValues>>,
): Record<string, RelationValues> {
  const result: Record<string, RelationValues> = { ...relations };
  for (const field of ['email', 'phone', 'name', 'company_name', 'event_slot_id']) {
    result[field] = { ...result[field], compute: false };
  }
  return result;
}

export interface PosOrderActionOverrides {
  readonly views: readonly (readonly [false, 'form'])[];
  readonly res_id: number | null;
}

/** `action_view_pos_order` (:71-75): overrides after loading the action. */
export function buildRegistrationPosOrderAction(
  posOrderId: number | null,
): PosOrderActionOverrides {
  return { views: [[false, 'form']], res_id: posOrderId };
}

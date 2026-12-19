// Pure ports of the pos.* domain builders of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/
//   pos_config.py:_get_paid_orders_config_domain :288-291
//   pos_session.py:_get_captured_payments_domain :668-669
//   pos_order.py:search_order_ids (state domain) :1208-1224
//   pos_session.py:_cron_generate_invoice_period  :459-487
//
// The port returns the logical domain as a tagged tree; the ORM search stays
// in the caller.

import type { OpaqueId } from './common';

export type DomainOperator = 'in' | '=' | '!=' | 'not in' | '>' | '<=';

export interface DomainCondition {
  readonly op: 'condition';
  readonly field: string;
  readonly operator: DomainOperator;
  readonly value: unknown;
}

export interface DomainGroup {
  readonly op: 'and' | 'or';
  readonly operands: readonly DomainNode[];
}

export type DomainNode = DomainCondition | DomainGroup;

function condition(field: string, operator: DomainOperator, value: unknown): DomainCondition {
  return { op: 'condition', field, operator, value };
}

function and(...operands: readonly DomainNode[]): DomainGroup {
  return { op: 'and', operands };
}

function or(...operands: readonly DomainNode[]): DomainGroup {
  return { op: 'or', operands };
}

/** _get_paid_orders_config_domain: the config and the configs it trusts. */
export function getPaidOrdersConfigDomain(
  configId: OpaqueId,
  trustedConfigIds: readonly OpaqueId[],
): DomainCondition {
  return condition('config_id', 'in', [configId, ...trustedConfigIds]);
}

/** _get_captured_payments_domain: payments of paid, invoiced or done orders of the sessions. */
export function getCapturedPaymentsDomain(sessionIds: readonly OpaqueId[]): DomainGroup {
  return and(
    condition('session_id', 'in', [...sessionIds]),
    condition('pos_order_id.state', 'in', ['paid', 'invoiced', 'done']),
  );
}

export type OrderStateFilter = 'paid' | 'cancelled';

/**
 * search_order_ids' state domain: cancelled orders, or for the paid view the
 * non-cancelled non-draft orders OR a draft order that is a refund.
 */
export function getSearchOrderStateDomain(stateFilter: OrderStateFilter): DomainNode {
  if (stateFilter === 'cancelled') return condition('state', '=', 'cancel');
  return or(
    condition('state', 'not in', ['cancel', 'draft']),
    and(condition('state', '!=', 'draft'), condition('is_refund', '=', true)),
  );
}

/**
 * _cron_generate_invoice_period: the closing hour must fall in the
 * (window start, window end] window, which wraps midnight when the start is
 * after the end.
 */
export function getClosingHourWindowDomain(windowStart: number, windowEnd: number): DomainGroup {
  if (windowStart <= windowEnd) {
    return and(
      condition('config_id.session_closing_daily_hour', '>', windowStart),
      condition('config_id.session_closing_daily_hour', '<=', windowEnd),
    );
  }
  return or(
    condition('config_id.session_closing_daily_hour', '>', windowStart),
    condition('config_id.session_closing_daily_hour', '<=', windowEnd),
  );
}

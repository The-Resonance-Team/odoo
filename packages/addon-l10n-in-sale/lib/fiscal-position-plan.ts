// The grouping and assignment half of _compute_fiscal_position_id,
// l10n_in_sale/models/sale_order.py:47-73. The fiscal-position search it calls
// is @odoo/pkg-tax/fiscal-position (account/models/partner.py:220-291).
import { getFiscalPosition } from '@odoo/pkg-tax/fiscal-position';
import type { FiscalPartnerInput } from '@odoo/pkg-tax/fiscal-position';

import { fiscalStateForSaleOrder, partnerFiscalPositionId } from './fiscal-state';
import type {
  SaleFiscalContext,
  SaleFiscalPositionAssignment,
  SaleOrderFiscalInput,
  SaleState,
} from './types';

interface Assignment {
  readonly fiscalPositionId: number | null;
  readonly source: 'standard' | 'manual' | 'auto';
}

function append<K, V>(groups: Map<K, V[]>, key: K, value: V): void {
  const group = groups.get(key);
  if (group) group.push(value);
  else groups.set(key, [value]);
}

/** The virtual `res.partner` Odoo builds from a fiscal state (:65-68). */
function virtualPartner(state: SaleState | null, context: SaleFiscalContext): FiscalPartnerInput {
  return {
    countryId: state?.countryId ?? null,
    stateId: state?.id ?? null,
    zip: null,
    vat: null,
    countryGroupIds:
      state === null ? [] : (context.countryGroupIdsByCountry.get(state.countryId) ?? []),
    manualFiscalPositionId: null,
  };
}

/**
 * `_compute_fiscal_position_id` for its l10n_in part (sale_order.py:47-73):
 * one assignment per input order, in input order.
 *
 * Non-Indian orders are delegated to the standard sale compute (source
 * 'standard'); this function assigns nothing for them. Indian orders are
 * grouped by their manual partner position (:53-56, first appearance order) and
 * the rest by fiscal state (:64). Each state group is resolved per company
 * (:70-73) with `_get_fiscal_position` on Odoo's virtual partner. Like Odoo's
 * compute, an Indian order with no matching position is assigned null.
 */
export function computeSaleOrderFiscalPositions(
  orders: readonly SaleOrderFiscalInput[],
  context: SaleFiscalContext,
): SaleFiscalPositionAssignment[] {
  const assignments = new Map<number, Assignment>();
  const inOrders: SaleOrderFiscalInput[] = [];
  for (const order of orders) {
    if (order.countryCode !== 'IN') {
      assignments.set(order.id, { fiscalPositionId: null, source: 'standard' });
    } else {
      inOrders.push(order);
    }
  }

  // orders_group_by_fp = in_orders.grouped(_get_partner_fiscal)
  const manualGroups = new Map<number, SaleOrderFiscalInput[]>();
  const withoutFiscal: SaleOrderFiscalInput[] = [];
  for (const order of inOrders) {
    const fiscalPositionId = partnerFiscalPositionId(order);
    if (fiscalPositionId === null) withoutFiscal.push(order);
    else append(manualGroups, fiscalPositionId, order);
  }
  for (const [fiscalPositionId, group] of manualGroups) {
    for (const order of group) {
      assignments.set(order.id, { fiscalPositionId, source: 'manual' });
    }
  }
  if (withoutFiscal.length === 0) return toAssignments(orders, assignments);

  // orders_without_fiscal.grouped(_get_fiscal_state)
  const stateGroups = new Map<
    number | null,
    { state: SaleState | null; orders: SaleOrderFiscalInput[] }
  >();
  for (const order of withoutFiscal) {
    const state = fiscalStateForSaleOrder(order, context);
    const key = state?.id ?? null;
    const group = stateGroups.get(key);
    if (group) group.orders.push(order);
    else stateGroups.set(key, { state, orders: [order] });
  }

  for (const { state, orders: stateOrders } of stateGroups.values()) {
    const partner = virtualPartner(state, context);
    // orders.grouped('company_id'), first appearance order.
    const companyGroups = new Map<number, SaleOrderFiscalInput[]>();
    for (const order of stateOrders) append(companyGroups, order.companyId, order);
    for (const [companyId, companyOrders] of companyGroups) {
      const company = context.companies.get(companyId);
      if (!company) {
        throw new Error(`No fiscal company input for company ${companyId}`);
      }
      const matched = getFiscalPosition(context.fiscalPositions, partner, company);
      if (typeof matched === 'string') {
        throw new Error(`Fiscal position ids must be numeric, got '${matched}'`);
      }
      for (const order of companyOrders) {
        assignments.set(order.id, { fiscalPositionId: matched, source: 'auto' });
      }
    }
  }
  return toAssignments(orders, assignments);
}

function toAssignments(
  orders: readonly SaleOrderFiscalInput[],
  assignments: ReadonlyMap<number, Assignment>,
): SaleFiscalPositionAssignment[] {
  return orders.map((order) => {
    const assignment = assignments.get(order.id);
    if (!assignment) throw new Error(`No assignment for order ${order.id}`);
    return { orderId: order.id, ...assignment };
  });
}

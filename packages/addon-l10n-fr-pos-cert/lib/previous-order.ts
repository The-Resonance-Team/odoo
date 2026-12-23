import { PosCertError } from './errors';
import type { Domain } from './types';

/** A `pos.order` reduced to the inalterability sequence fields. */
export interface SecureOrderRef {
  readonly id: number;
  readonly companyId: number;
  readonly sequenceNumber: number;
}

const DUPLICATE_MESSAGE =
  'An error occurred when computing the inalterability. Impossible to get the unique previous posted point of sale order.';

/**
 * The search `_compute_previous_order` runs for one company
 * (models/pos.py:66-70): posted orders of that company carrying one of the
 * previous sequence numbers.
 */
export function previousOrderSearchDomain(
  companyId: number,
  previousSequenceNumbers: readonly number[],
): Domain {
  return [
    ['state', 'in', ['paid', 'done']],
    ['company_id', '=', companyId],
    ['l10n_fr_secure_sequence_number', 'in', previousSequenceNumbers],
  ];
}

/**
 * `pos.order._compute_previous_order` (models/pos.py:56-79), per company:
 * an order with sequence `n` links to the unique posted order with sequence
 * `n - 1`; sequence 0/1 has no previous one (sequence 0 is never considered,
 * models/pos.py:63-65); several candidates raise Odoo's `UserError`.
 *
 * `orders` are the orders being computed (their `previous_order_id`), and
 * `postedOrders` is the result of `previousOrderSearchDomain` per company
 * (the caller runs the search). Orders without a sequence are skipped, like
 * Odoo's `filtered`; the result maps each eligible order id to the previous
 * order id, or `false` when there is none.
 */
export function computePreviousOrders(
  orders: readonly SecureOrderRef[],
  postedOrders: readonly SecureOrderRef[],
): ReadonlyMap<number, number | false> {
  const byCompany = new Map<number, SecureOrderRef[]>();
  for (const order of orders) {
    if (!order.sequenceNumber) continue;
    const group = byCompany.get(order.companyId) ?? [];
    group.push(order);
    byCompany.set(order.companyId, group);
  }

  const result = new Map<number, number | false>();
  for (const [companyId, companyOrders] of byCompany) {
    const previousSequenceNumbers = companyOrders
      .filter((order) => order.sequenceNumber > 1)
      .map((order) => order.sequenceNumber - 1);
    const candidates = postedOrders.filter(
      (order) =>
        order.companyId === companyId && previousSequenceNumbers.includes(order.sequenceNumber),
    );
    const bySequence = new Map<number, number[]>();
    for (const candidate of candidates) {
      const ids = bySequence.get(candidate.sequenceNumber) ?? [];
      ids.push(candidate.id);
      bySequence.set(candidate.sequenceNumber, ids);
    }
    for (const order of companyOrders) {
      const matches = bySequence.get(order.sequenceNumber - 1) ?? [];
      if (matches.length > 1) throw new PosCertError('duplicate_previous_order', DUPLICATE_MESSAGE);
      result.set(order.id, matches[0] ?? false);
    }
  }
  return result;
}

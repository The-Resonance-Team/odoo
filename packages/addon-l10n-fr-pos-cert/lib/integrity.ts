import { PosCertError } from './errors';
import { computeOrderHash } from './hash';
import type { Domain } from './types';

/**
 * The hash-integrity check of `res.company._check_pos_hash_integrity`
 * (models/res_company.py:51-99): walk the posted orders in secure sequence
 * order, recompute each hash from the previous one and report corruption.
 */

/** One order of the integrity walk, in secure sequence order. */
export interface ChainOrder {
  readonly id: number;
  readonly name: string;
  /** The stored `l10n_fr_hash` (empty when unset). */
  readonly hash: string;
  /** The canonical string recomputed from the order's current data. */
  readonly stringToHash: string;
  /** Raw `date_order`, used to pick the first and last transaction. */
  readonly dateOrder: string;
  /** `ctx_tz(order, 'date_order')` for the report; formatting is the caller's. */
  readonly displayDateOrder: string;
}

export interface HashChainCheck {
  readonly corruptedOrders: readonly string[];
  /** The last corruption message, or `null` when every hash matched. */
  readonly message: string | null;
  readonly firstOrder: ChainOrder;
  readonly lastOrder: ChainOrder;
}

/** The orders the check searches (models/res_company.py:63-64). */
export function integrityOrderDomain(companyId: number): Domain {
  return [
    ['state', 'in', ['paid', 'done']],
    ['company_id', '=', companyId],
    ['l10n_fr_secure_sequence_number', '!=', 0],
  ];
}

/** The search order of the integrity check (models/res_company.py:64). */
export const INTEGRITY_ORDER = 'l10n_fr_secure_sequence_number ASC';

export interface HashIntegrityReport {
  readonly result: Readonly<Record<string, string>> | 'None';
  readonly msg_alert: string | 'None';
  readonly printing_date: string;
  readonly corrupted_orders: string | 'None';
}

/**
 * The body of `_check_pos_hash_integrity` for a company and the orders the
 * domain returned: it raises Odoo's two `UserError`s (not unalterable, no
 * order), then walks the chain. A corrupted order's stored hash still seeds
 * the next computation, exactly like `previous_hash = order.l10n_fr_hash`
 * (models/res_company.py:76), so every later order is reported too.
 */
export function verifyHashChain(input: {
  readonly accountingUnalterable: boolean;
  readonly companyName: string;
  readonly orders: readonly ChainOrder[];
}): HashChainCheck {
  if (!input.accountingUnalterable) {
    throw new PosCertError(
      'accounting_not_unalterable',
      `Accounting is not unalterable for the company ${input.companyName}. This mechanism is designed for companies where accounting is unalterable.`,
    );
  }
  if (input.orders.length === 0) {
    throw new PosCertError(
      'no_hash_integrity_orders',
      `There isn't any order flagged for data inalterability yet for the company ${input.companyName}. This mechanism only runs for point of sale orders generated after the installation of the module France - Certification CGI 286 I-3 bis. - POS`,
    );
  }

  let previousHash = '';
  const corruptedOrders: string[] = [];
  let message: string | null = null;
  for (const order of input.orders) {
    if (order.hash !== computeOrderHash(previousHash, order.stringToHash)) {
      corruptedOrders.push(order.name);
      message = `Corrupted data on point of sale order with id ${order.id}.`;
    }
    previousHash = order.hash;
  }

  const byDate = [...input.orders].sort((a, b) =>
    a.dateOrder < b.dateOrder ? -1 : a.dateOrder > b.dateOrder ? 1 : 0,
  );
  return {
    corruptedOrders,
    message,
    firstOrder: byDate[0],
    lastOrder: byDate[byDate.length - 1],
  };
}

/**
 * The values the report model receives (models/res_company.py:83-97):
 * first/last transaction name, hash and formatted date from `date_order`,
 * the last corruption message, the printing date, and the comma-joined
 * corrupted order names. Odoo's `'None'` placeholders are preserved.
 * `pos_reference` and `write_date` are built by `build_order_info` but never
 * used by the report, so they are not part of the result.
 */
export function integrityReportValues(
  check: HashChainCheck,
  printingDate: string,
): HashIntegrityReport {
  return {
    result: {
      first_order_name: check.firstOrder.name,
      first_order_hash: check.firstOrder.hash,
      first_order_date: check.firstOrder.displayDateOrder,
      last_order_name: check.lastOrder.name,
      last_order_hash: check.lastOrder.hash,
      last_order_date: check.lastOrder.displayDateOrder,
    },
    msg_alert: check.message ?? 'None',
    printing_date: printingDate,
    corrupted_orders: check.corruptedOrders.length > 0 ? check.corruptedOrders.join(', ') : 'None',
  };
}

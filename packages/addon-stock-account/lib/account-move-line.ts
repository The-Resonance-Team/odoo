// Pure ports of the stock_account extension of account.move.line.
// Source: odoo-old/addons/stock_account/models/account_move_line.py (pinned
// 67611077d3ee):
//   _compute_cogs_move_ids :14-15
//   _set_cogs              :17-46
//   _get_cogs_value        :48-65
//   _get_cogs_qty          :67-72
// Recordset writes, sudo, the lock-date read and `_get_cogs_lines_vals` stay in
// the caller: these functions only decide values.

import type { MoveState } from '@odoo/addon-account';

// ---------------------------------------------------------------------------
// _compute_cogs_move_ids (:14-15)
// ---------------------------------------------------------------------------

/**
 * `_compute_cogs_move_ids` (:14-15): the compute always clears the field; the
 * many2many is filled by the stock moves pointing at the line.
 */
export function computeCogsMoveIds(): readonly bigint[] {
  return [];
}

// ---------------------------------------------------------------------------
// _set_cogs (:17-46)
// ---------------------------------------------------------------------------

/** One existing COGS line (`self` in `_set_cogs`), projected to the fields read. */
export interface CogsLine {
  /** The account.move.line id. */
  readonly lineId: bigint;
  /** `move_id`. */
  readonly moveId: bigint;
  /** `account_id`. */
  readonly accountId: bigint | null;
  /** `cogs_origin_id`. */
  readonly cogsOriginId: bigint | null;
  /** `balance`. */
  readonly balance: number;
  /** `product_id`. */
  readonly productId: bigint | null;
}

/** The `cogs_origin_id.move_id` of a group, projected to the fields read. */
export interface CogsOriginMove {
  readonly moveId: bigint;
  readonly name: string;
  readonly state: MoveState;
  /** `bool(company._get_lock_date_violations(date, purchase=False))`. */
  readonly locked: boolean;
}

/** One `account_move._get_cogs_lines_vals()` result. */
export interface CogsLineVals {
  readonly account_id: bigint;
  readonly cogs_origin_id: bigint;
  readonly product_id: bigint;
  readonly balance: number;
  readonly name?: string;
  readonly [key: string]: unknown;
}

export interface CogsWrite<V extends CogsLineVals> {
  readonly lineId: bigint;
  readonly vals: V & { readonly balance: number };
}

export interface CogsCorrection<V extends CogsLineVals> {
  readonly vals: V & { readonly balance: number; readonly name: string };
}

export interface CogsPlan<V extends CogsLineVals> {
  readonly writes: readonly CogsWrite<V>[];
  readonly corrections: readonly CogsCorrection<V>[];
}

export interface CogsSetInput<V extends CogsLineVals> {
  /** The COGS lines grouped by `cogs_origin_id` (the grouping is done here). */
  readonly lines: readonly CogsLine[];
  /** The `move_id` of each origin line, keyed by origin line id. */
  readonly originMoves: ReadonlyMap<bigint, CogsOriginMove>;
  /** `_get_cogs_lines_vals()` per origin line id. */
  readonly valsByOrigin: ReadonlyMap<bigint, readonly V[]>;
  /** `product.name` by product id. */
  readonly productName: (productId: bigint) => string;
}

/**
 * `_set_cogs` (:17-46): re-evaluate the COGS of the originating invoice lines.
 * Lines are grouped by `cogs_origin_id`; a group whose origin move is not
 * posted is skipped. For each returned vals, the matching COGS line is the one
 * of the same move, account and origin. When the move's period is open the
 * delta is added to the vals and written on that line; otherwise the vals are
 * returned as a correction, named "move - product", so the caller can book
 * them. `sudo()`, the lock-date read, `_get_cogs_lines_vals()` and the writes
 * are the caller's.
 */
export function planCogsCorrection<V extends CogsLineVals = CogsLineVals>(
  input: CogsSetInput<V>,
): CogsPlan<V> {
  const groups = new Map<bigint, CogsLine[]>();
  for (const line of input.lines) {
    if (line.cogsOriginId === null) {
      continue;
    }
    const group = groups.get(line.cogsOriginId);
    if (group) {
      group.push(line);
    } else {
      groups.set(line.cogsOriginId, [line]);
    }
  }

  const writes: CogsWrite<V>[] = [];
  const corrections: CogsCorrection<V>[] = [];
  for (const [originId, lines] of groups) {
    const move = input.originMoves.get(originId);
    if (!move || move.state !== 'posted') {
      continue;
    }
    for (const vals of input.valsByOrigin.get(originId) ?? []) {
      const cogsLine = lines.find(
        (line) =>
          line.moveId === move.moveId &&
          line.accountId === vals.account_id &&
          line.cogsOriginId === vals.cogs_origin_id,
      );
      if (!move.locked && cogsLine) {
        writes.push({
          lineId: cogsLine.lineId,
          vals: { ...vals, balance: vals.balance + cogsLine.balance },
        });
      } else {
        const productId = cogsLine?.productId ?? vals.product_id;
        corrections.push({
          vals: {
            ...vals,
            name: `${move.name} - ${input.productName(productId)}`,
          },
        });
      }
    }
  }
  return { writes, corrections };
}

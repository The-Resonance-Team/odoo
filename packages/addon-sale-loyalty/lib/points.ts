// Coupon point decisions of sale_loyalty: _get_real_points_for_coupon
// (sale_order.py:933-955), _get_point_changes (:919-931),
// _add_loyalty_history_lines' aggregation (:93-118) and
// _add_points_for_coupon / _update_programs_and_rewards' point sync
// (:957-986, :1315-1361). The coupon records and writes stay with the caller.

import { roundCurrency } from '@odoo/pkg-currency';

export interface CouponPointEntry {
  readonly couponId: bigint;
  readonly points: number;
}

export interface CouponRewardLine {
  readonly couponId: bigint | null;
  readonly pointsCost: number;
}

export interface RealPointsInput {
  readonly couponId: bigint;
  readonly couponPoints: number;
  readonly orderState: string;
  readonly programAppliesOn: string;
  readonly couponPointEntries: readonly CouponPointEntry[];
  readonly rewardLines: readonly CouponRewardLine[];
  /** any(rule.reward_point_mode == 'money' for rule in coupon.program_id.rule_ids) */
  readonly hasMoneyRule: boolean;
  readonly currencyRounding: number;
}

/**
 * _get_real_points_for_coupon: card points, plus this order's points unless
 * the program applies on future orders, minus the points already spent by
 * rewards; rounded to the currency only for money-based programs, so
 * dimensionless points survive a large currency rounding.
 */
export function computeRealPointsForCoupon(input: RealPointsInput): number {
  let points = input.couponPoints;
  if (input.orderState !== 'sale' && input.orderState !== 'done') {
    if (input.programAppliesOn !== 'future') {
      for (const entry of input.couponPointEntries) {
        if (entry.couponId === input.couponId) points += entry.points;
      }
    }
    for (const line of input.rewardLines) {
      if (line.couponId === input.couponId) points -= line.pointsCost;
    }
  }
  if (input.hasMoneyRule) points = roundCurrency(points, input.currencyRounding);
  return points;
}

export interface PointChangeRewardLine {
  readonly couponId: bigint | null;
  readonly rewardId: bigint | null;
  readonly pointsCost: number;
}

/**
 * _get_point_changes: the change in points per coupon for this order, from
 * the point entries it will give and the reward lines it consumes.
 */
export function computePointChanges(input: {
  readonly couponPointEntries: readonly CouponPointEntry[];
  readonly orderLines: readonly PointChangeRewardLine[];
}): Map<bigint, number> {
  const pointsPerCoupon = new Map<bigint, number>();
  const add = (couponId: bigint, points: number) => {
    pointsPerCoupon.set(couponId, (pointsPerCoupon.get(couponId) ?? 0) + points);
  };
  for (const entry of input.couponPointEntries) add(entry.couponId, entry.points);
  for (const line of input.orderLines) {
    if (line.rewardId === null || line.couponId === null) continue;
    add(line.couponId, -line.pointsCost);
  }
  return pointsPerCoupon;
}

export interface CouponPointsTotals {
  readonly couponId: bigint;
  readonly issued: number;
  readonly cost: number;
}

/**
 * The aggregation of _add_loyalty_history_lines: 'issued' is assigned (the
 * last entry wins, as in Odoo), 'cost' accumulates over the reward lines.
 * The loyalty.history creation that consumes it is out of scope.
 */
export function aggregatePointsPerCoupon(input: {
  readonly couponPointEntries: readonly CouponPointEntry[];
  readonly orderLines: readonly CouponRewardLine[];
}): CouponPointsTotals[] {
  const perCoupon = new Map<bigint, { issued: number; cost: number }>();
  const entryFor = (couponId: bigint) => {
    const current = perCoupon.get(couponId);
    if (current) return current;
    const created = { issued: 0, cost: 0 };
    perCoupon.set(couponId, created);
    return created;
  };
  for (const couponPoint of input.couponPointEntries) {
    entryFor(couponPoint.couponId).issued = couponPoint.points;
  }
  for (const line of input.orderLines) {
    if (line.couponId === null) continue;
    entryFor(line.couponId).cost += line.pointsCost;
  }
  return [...perCoupon].map(([couponId, totals]) => ({ couponId, ...totals }));
}

export interface ExistingCouponPointEntry {
  readonly id: bigint;
  readonly couponId: bigint;
  readonly points: number;
}

export interface CouponPointUpdate {
  readonly couponId: bigint;
  readonly points: number;
}

export interface CouponPointPlan {
  readonly updates: readonly { readonly entryId: bigint; readonly points: number }[];
  readonly creates: readonly CouponPointUpdate[];
}

/**
 * The write plan of _add_points_for_coupon: existing entries are updated in
 * place, the remaining coupons are created as new entries.
 */
export function planCouponPointUpdates(input: {
  readonly existingEntries: readonly ExistingCouponPointEntry[];
  readonly updates: readonly CouponPointUpdate[];
}): CouponPointPlan {
  const remaining = new Map(input.updates.map((update) => [update.couponId, update.points]));
  const updates: { entryId: bigint; points: number }[] = [];
  for (const entry of input.existingEntries) {
    const points = remaining.get(entry.couponId);
    if (points === undefined) continue;
    updates.push({ entryId: entry.id, points });
    remaining.delete(entry.couponId);
  }
  // The Map preserves the input order of the remaining coupons.
  const creates: CouponPointUpdate[] = [];
  for (const [couponId, points] of remaining) creates.push({ couponId, points });
  return { updates, creates };
}

export interface ProgramPointSyncPlan {
  readonly updates: readonly { readonly entryId: bigint; readonly points: number }[];
  /** Points for the coupons that must be created after the existing entries. */
  readonly createPoints: readonly number[];
  readonly unlinkEntryIds: readonly bigint[];
}

/**
 * The point-entry part of _update_programs_and_rewards (:1339-1360): zero
 * changes are dropped (a nominative program keeps a single zero), entries are
 * zipped with the changes, extra changes create coupons and extra entries are
 * unlinked.
 */
export function planProgramPointSync(input: {
  readonly entryIds: readonly bigint[];
  readonly pointChanges: readonly number[];
  readonly isNominative: boolean;
}): ProgramPointSyncPlan {
  let changes = input.pointChanges.filter((points) => points);
  if (changes.length === 0 && input.isNominative) changes = [0];
  const updates = input.entryIds
    .slice(0, changes.length)
    .map((entryId, index) => ({ entryId, points: changes[index] }));
  return {
    updates,
    createPoints: changes.slice(input.entryIds.length),
    unlinkEntryIds: input.entryIds.slice(changes.length),
  };
}

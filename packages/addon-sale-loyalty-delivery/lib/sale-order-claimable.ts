// Pure claimable-reward filtering from
// odoo-old/addons/sale_loyalty_delivery/models/sale_order.py:65-75.

import { SHIPPING_REWARD_TYPE } from './loyalty-reward';

export interface ClaimableReward {
  readonly rewardType: string;
}

/**
 * _get_claimable_rewards: once a shipping reward has been claimed on the order,
 * no other shipping reward can be claimed at the same time; coupons left
 * without any claimable reward are dropped.
 */
export function filterClaimableRewards<Key, Reward extends ClaimableReward>(
  claimedRewardTypes: readonly string[],
  claimableRewards: ReadonlyMap<Key, readonly Reward[]>,
): Map<Key, Reward[]> {
  if (!claimedRewardTypes.includes(SHIPPING_REWARD_TYPE)) {
    return new Map([...claimableRewards].map(([key, rewards]) => [key, [...rewards]]));
  }
  const filtered = new Map<Key, Reward[]>();
  for (const [key, rewards] of claimableRewards) {
    const other = rewards.filter((reward) => reward.rewardType !== SHIPPING_REWARD_TYPE);
    if (other.length > 0) {
      filtered.set(key, other);
    }
  }
  return filtered;
}

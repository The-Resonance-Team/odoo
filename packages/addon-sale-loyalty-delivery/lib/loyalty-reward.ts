// Pure reward_type selection and description of the shipping reward
// (odoo-old/addons/sale_loyalty_delivery/models/loyalty_reward.py:9-26).

export const SHIPPING_REWARD_TYPE = 'shipping';
export const SHIPPING_REWARD_SELECTION_ADD: readonly (readonly [string, string])[] = [
  [SHIPPING_REWARD_TYPE, 'Free Shipping'],
];
export const SHIPPING_REWARD_ONDELETE = { shipping: 'set default' } as const;
export const SHIPPING_REWARD_DESCRIPTION = 'Free shipping';

export interface RewardCurrency {
  /** Odoo's currency_id.position; "before" puts the symbol first. */
  readonly position: string;
  readonly symbol: string;
}

export interface ShippingRewardDescriptionInput {
  /** A falsy amount (0 or null) means no maximum. */
  readonly discountMaxAmount: number | null;
  readonly currency?: RewardCurrency | null;
}

/**
 * Python's "%g" format with default precision 6: up to 6 significant digits,
 * scientific notation when the exponent is < -4 or >= 6, no trailing zeros.
 */
export function formatPythonG(value: number): string {
  if (!Number.isFinite(value)) {
    return value < 0 ? '-inf' : String(value);
  }
  if (value === 0) {
    return Object.is(value, -0) ? '-0' : '0';
  }
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const exponent = Math.floor(Math.log10(abs));
  const precision = 6;
  if (exponent < -4 || exponent >= precision) {
    let mantissa = (abs / 10 ** exponent).toFixed(precision - 1);
    mantissa = mantissa.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
    const expSign = exponent >= 0 ? '+' : '-';
    return `${sign}${mantissa}e${expSign}${String(Math.abs(exponent)).padStart(2, '0')}`;
  }
  const decimals = Math.max(0, precision - 1 - exponent);
  let fixed = abs.toFixed(decimals);
  if (decimals > 0) {
    fixed = fixed.replace(/\.?0+$/, '');
  }
  return `${sign}${fixed}`;
}

/** _compute_description for a shipping reward: "Free shipping" plus an optional "(Max ...)". */
export function computeShippingRewardDescription(input: ShippingRewardDescriptionInput): string {
  let description = SHIPPING_REWARD_DESCRIPTION;
  if (input.discountMaxAmount) {
    const amount = formatPythonG(input.discountMaxAmount);
    const symbol = input.currency?.symbol ?? '';
    const formattedAmount =
      input.currency?.position === 'before' ? `${symbol} ${amount}` : `${amount} ${symbol}`;
    description += ` (Max ${formattedAmount})`;
  }
  return description;
}

export interface RewardWithType {
  readonly rewardType: string;
}

/** The shipping rewards whose description this override computes; the rest go to super(). */
export function partitionShippingRewards<T extends RewardWithType>(
  rewards: readonly T[],
): { readonly shipping: T[]; readonly other: T[] } {
  const shipping: T[] = [];
  const other: T[] = [];
  for (const reward of rewards) {
    (reward.rewardType === SHIPPING_REWARD_TYPE ? shipping : other).push(reward);
  }
  return { shipping, other };
}

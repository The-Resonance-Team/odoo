/**
 * The e-commerce order line display merges the several discount lines a
 * program creates when it applies to products with different taxes.
 */

export interface WebsiteRewardLine {
  id: number;
  orderId: number;
  rewardId: number | null;
  rewardType: string | null;
  couponId: number | null;
  rewardIdentifierCode: string | null;
  productId: number;
  productUomId: number;
  name: string;
  nameShort: string;
  priceUnit: number;
  priceSubtotal: number;
  priceTotal: number;
}

export interface MergedWebsiteOrderLine {
  productId: number;
  taxIds: false;
  priceUnit: number;
  priceSubtotal: number;
  priceTotal: number;
  discount: 0;
  name: string;
  productUomQty: 1;
  productUomId: number;
  orderId: number;
  isRewardLine: true;
  couponId: number;
  rewardId: number;
}

/**
 * Build the temporary merged discount lines added to `website_order_line`.
 *
 * Lines are grouped by reward, coupon and reward identifier code; only groups
 * whose reward is a discount produce a merged line, without taxes, whose
 * amounts are the sums of the group and whose name is the first line's short
 * name. The product, UoM and order come from the first line of the group.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:103-154`
 * (`SaleOrder._compute_website_order_line`).
 */
export function mergeWebsiteRewardLines(
  lines: readonly WebsiteRewardLine[],
): MergedWebsiteOrderLine[] {
  const groups = new Map<string, WebsiteRewardLine[]>();
  for (const line of lines) {
    if (line.rewardId === null || line.couponId === null) {
      continue;
    }
    const key = [line.rewardId, line.couponId, line.rewardIdentifierCode ?? ''].join(':');
    const group = groups.get(key) ?? [];
    if (!group.some((existing) => existing.id === line.id)) {
      group.push(line);
    }
    groups.set(key, group);
  }

  const merged: MergedWebsiteOrderLine[] = [];
  for (const group of groups.values()) {
    const first = group[0];
    if (first.rewardType !== 'discount' || first.couponId === null || first.rewardId === null) {
      continue;
    }
    merged.push({
      productId: first.productId,
      taxIds: false,
      priceUnit: group.reduce((total, line) => total + line.priceUnit, 0),
      priceSubtotal: group.reduce((total, line) => total + line.priceSubtotal, 0),
      priceTotal: group.reduce((total, line) => total + line.priceTotal, 0),
      discount: 0,
      name: first.nameShort,
      productUomQty: 1,
      productUomId: first.productUomId,
      orderId: first.orderId,
      isRewardLine: true,
      couponId: first.couponId,
      rewardId: first.rewardId,
    });
  }
  return merged;
}

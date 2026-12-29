// Pure ports of the stock_delivery stock.put.in.pack wizard computes.
// Source: odoo-old/addons/stock_delivery/wizard/stock_put_in_pack.py (pinned
// 67611077d3ee), lines cited per function.
// UoM conversion, the wizard record and the translated warning messages stay
// with the caller.

export interface PutInPackShippingWeightInput {
  /** package_type_id.base_weight; null when no package type. */
  readonly packageTypeBaseWeight: number | null;
  /** result_package_id.package_type_id.base_weight; null without a result package. */
  readonly resultPackageTypeBaseWeight: number | null;
  /** result_package_id.shipping_weight; null without a result package. */
  readonly resultPackageShippingWeight: number | null;
  /** Move lines with their quantity already converted to the product UoM. */
  readonly moveLines: readonly { readonly qty: number; readonly productWeight: number }[];
  readonly packages: readonly { readonly shippingWeight: number }[];
}

/**
 * `_compute_shipping_weight` (:16-32): the package type base weight (the
 * existing package's when there is no package type), plus the existing
 * package shipping weight, every move line quantity times its product
 * weight, and every selected package's shipping weight.
 */
export function computePutInPackShippingWeight(input: PutInPackShippingWeightInput): number {
  let totalWeight = input.packageTypeBaseWeight || input.resultPackageTypeBaseWeight || 0.0;
  if (input.resultPackageShippingWeight != null) {
    totalWeight += input.resultPackageShippingWeight;
  }
  for (const moveLine of input.moveLines) {
    totalWeight += moveLine.qty * moveLine.productWeight;
  }
  for (const pkg of input.packages) {
    totalWeight += pkg.shippingWeight;
  }
  return totalWeight;
}

export interface PackageWeightWarning {
  readonly title: 'packageTooHeavy';
  readonly message: 'exceedsPackageType' | 'exceedsExistingPackageType';
}

/**
 * `_onchange_package_type_weight` (:34-47): with a carrier type and a maximum
 * weight exceeded, a warning is raised; its text differs when the package type
 * is the wizard's or the existing package's. Messages are codes here, the
 * translations stay with the caller.
 */
export function checkPackageMaxWeight(input: {
  readonly packageCarrierType: string | null;
  readonly maxWeight: number | null;
  readonly shippingWeight: number;
  readonly hasPackageType: boolean;
}): PackageWeightWarning | null {
  if (input.packageCarrierType && input.maxWeight && input.shippingWeight > input.maxWeight) {
    return {
      title: 'packageTooHeavy',
      message: input.hasPackageType ? 'exceedsPackageType' : 'exceedsExistingPackageType',
    };
  }
  return null;
}

/**
 * `_get_put_in_pack_context` (:49-55): the shipping weight is only added to
 * the context when a package carrier type is set.
 */
export function mergePutInPackContext(
  baseContext: Readonly<Record<string, unknown>>,
  shippingWeight: number,
  packageCarrierType: string | null,
): Record<string, unknown> {
  if (!packageCarrierType) return { ...baseContext };
  return { ...baseContext, weight: shippingWeight };
}

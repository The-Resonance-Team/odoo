// Pure ports of the stock_delivery package label layout.
// Source: odoo-old/addons/stock_delivery/wizard/stock_package_label_layout.py
// (pinned 67611077d3ee), lines cited per function.
// The wizard record and the translated templates stay with the caller.

export interface PackageLabelValuesInput {
  readonly baseLabel: Readonly<Record<string, unknown>>;
  readonly barcodeValue: string;
  readonly shippingWeight: number;
  readonly weight: number;
  readonly weightUomName: string;
  readonly validSscc: boolean;
  readonly weightIsKg: boolean;
  readonly weightUomRounding: number;
  /** Translated weight text template; kind distinguishes shipping weight from weight. */
  readonly formatWeightText: (kind: 'shipping' | 'weight', weight: number, uom: string) => string;
}

export interface PackageLabelValuesPlan {
  readonly label: Readonly<Record<string, unknown>>;
  readonly weightKind: 'shipping' | 'weight' | null;
}

/**
 * The number of decimals of a rounding, as `str(rounding).split('.')[1]` counts
 * them. Exponent notation (1e-05) is expanded instead of failing.
 */
export function countRoundingDecimals(rounding: number): number {
  const [mantissa, exponentText] = String(rounding).split('e');
  const fraction = mantissa.split('.')[1]?.length ?? 0;
  const exponent = exponentText ? Number(exponentText) : 0;
  return Math.max(0, fraction - exponent);
}

/**
 * `_prepare_package_label_values` (:7-31): the label text shows the shipping
 * weight when set, else the weight; for a valid SSCC a six-digit weight is
 * appended to the barcode with the kg (310) or other (320) application
 * identifier and the rounding's decimals. It is skipped when there is no
 * weight or the weight needs more than six digits.
 */
export function planPackageLabelValues(input: PackageLabelValuesInput): PackageLabelValuesPlan {
  const weight = input.shippingWeight || input.weight;
  if (!weight) return { label: { ...input.baseLabel }, weightKind: null };
  const weightKind = input.shippingWeight ? 'shipping' : 'weight';
  const label: Record<string, unknown> = {
    ...input.baseLabel,
    weight_text: input.formatWeightText(weightKind, weight, input.weightUomName),
  };
  if (!input.validSscc) return { label, weightKind };
  const weightStr = String(Math.trunc(weight / input.weightUomRounding));
  if (weightStr.length > 6) return { label, weightKind };
  const applicationIdentifier = input.weightIsKg ? '310' : '320';
  const decimals = countRoundingDecimals(input.weightUomRounding);
  label.barcode_value = `${input.barcodeValue}${applicationIdentifier}${decimals}${weightStr.padStart(6, '0')}`;
  return { label, weightKind };
}

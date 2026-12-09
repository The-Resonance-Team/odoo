/**
 * Vietnam 8% reduced VAT windows, supplied by the user from the primary legal
 * texts (ticket #82). This is not Odoo data: odoo-old @67611077d3ee ships 8%
 * and 10% as separate tax records with no effective dates, so this module
 * records the dated legal input next to the deployment bundle that uses it
 * (ADR 0011: a localization ships a dated rate version only when someone
 * provides the effective dates and the legal text).
 *
 * The windows are inclusive calendar days. They do not cover every day: in
 * the gaps (and after the last window) the 8% taxes have no applicable rate
 * version, which is the intended legal guard. Selection fails closed with
 * 'no_version_for_date'; ADR 0011 has no nearest- or current-rate fallback.
 *
 * Scope stated by the decrees: 10% VAT is reduced to 8% for goods and
 * services except the lists in each decree's appendices (telecom, finance,
 * banking, securities, insurance, real estate, metal and mining products
 * except coal; excise goods), applying at import, production, processing and
 * trade stages. The tax records themselves stay exactly as Odoo ships them;
 * only the 8% family's rate versions carry the dates.
 */

/** One inclusive window during which the Vietnam 8% VAT applies. */
export interface VnVatReductionWindow {
  /** First reduced-rate day, inclusive ('YYYY-MM-DD'). */
  readonly effectiveFrom: string;
  /** Last reduced-rate day, inclusive ('YYYY-MM-DD'). */
  readonly effectiveTo: string;
  /** The government decree that set the window. */
  readonly decree: string;
  /** The National Assembly resolution the decree implements, when it names one. */
  readonly resolution: string | null;
}

/** Reduced Vietnam VAT rate in every window, in percent. */
export const VN_VAT_REDUCTION_RATE = 8;

/**
 * The confirmed windows, in order. Legal citations live here and in the
 * companion VAT-REDUCTION.md; tests pin the exact table so a window cannot
 * change silently.
 */
export const VN_VAT_REDUCTION_WINDOWS: readonly VnVatReductionWindow[] = [
  {
    effectiveFrom: '2022-02-01',
    effectiveTo: '2022-12-31',
    decree: 'Nghị định 15/2022/NĐ-CP',
    resolution: 'Nghị quyết 43/2022/QH15',
  },
  {
    effectiveFrom: '2023-07-01',
    effectiveTo: '2023-12-31',
    decree: 'Nghị định 44/2023/NĐ-CP',
    resolution: 'Nghị quyết 101/2023/QH15',
  },
  {
    effectiveFrom: '2024-01-01',
    effectiveTo: '2024-06-30',
    decree: 'Nghị định 94/2023/NĐ-CP',
    resolution: 'Nghị quyết 110/2023/QH15',
  },
  {
    effectiveFrom: '2024-07-01',
    effectiveTo: '2024-12-31',
    decree: 'Nghị định 72/2024/NĐ-CP',
    resolution: null,
  },
  {
    effectiveFrom: '2025-01-01',
    effectiveTo: '2025-06-30',
    decree: 'Nghị định 180/2024/NĐ-CP',
    resolution: 'Nghị quyết 174/2024/QH15',
  },
  {
    effectiveFrom: '2025-07-01',
    effectiveTo: '2026-12-31',
    decree: 'Nghị định 174/2025/NĐ-CP',
    resolution: 'Nghị quyết 204/2025/QH15',
  },
];

/** Parses a 'YYYY-MM-DD' day as UTC midnight, the storage convention for a @db.Date column. */
export function utcDay(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Formats a stored @db.Date value as its 'YYYY-MM-DD' day. */
export function dayText(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** One rate-version row the loader writes for a bundle tax. */
export interface VnRateVersionRow {
  readonly amountType: string;
  readonly amount: string;
  readonly effectiveFrom: string | null;
  readonly effectiveTo: string | null;
}

/**
 * Rate versions for one bundle tax: the six dated windows for the 8% family
 * (every VN tax whose amount is 8%: sale, purchase, non-deductible, import and
 * the import component taxes), and one unbounded version for every other tax,
 * which is how an Odoo tax without provided dates imports (ADR 0011). The 10%
 * taxes keep that single all-time version: Odoo never changes their rate.
 */
export function vnRateVersionsForTax(tax: {
  readonly amount: string | null;
  readonly amountType: string;
}): readonly VnRateVersionRow[] {
  const amount = tax.amount;
  if (amount !== null && Number(amount) === VN_VAT_REDUCTION_RATE) {
    return VN_VAT_REDUCTION_WINDOWS.map((window) => ({
      amountType: tax.amountType,
      amount,
      effectiveFrom: window.effectiveFrom,
      effectiveTo: window.effectiveTo,
    }));
  }
  return [
    {
      amountType: tax.amountType,
      amount: amount ?? '0',
      effectiveFrom: null,
      effectiveTo: null,
    },
  ];
}

import type { EarningsScaleLine } from './earnings-scale';

/**
 * The earnings scales shipped by data/earnings_table_data.xml, as pure
 * payload. Loading them into records is data loading and belongs to the
 * ledger; the bracket tables are what the computation needs.
 *
 * Source: odoo-old/addons/l10n_ar_withholding/data/earnings_table_data.xml
 * (pinned 67611077d3ee).
 */

/** One `l10n_ar.earnings.scale` with its ordered brackets. */
export interface EarningsScale {
  /** The Odoo xmlid, `l10n_ar_withholding.<id>`. */
  readonly xmlid: string;
  /** `name`. */
  readonly name: string;
  /** `line_ids`, in `to_amount` order. */
  readonly lines: readonly EarningsScaleLine[];
}

/** `normal_scale`: the general earnings table. */
export const NORMAL_SCALE: EarningsScale = {
  xmlid: 'l10n_ar_withholding.normal_scale',
  name: 'Normal Scale',
  lines: [
    { toAmount: 8000, percentage: 5 },
    { toAmount: 16000, percentage: 9 },
    { toAmount: 24000, percentage: 12 },
    { toAmount: 32000, percentage: 15 },
    { toAmount: 48000, percentage: 19 },
    { toAmount: 64000, percentage: 23 },
    { toAmount: 96000, percentage: 27 },
    { toAmount: 999999999, percentage: 31 },
  ],
};

/** `scale_119`: the regime-119 table. */
export const SCALE_119: EarningsScale = {
  xmlid: 'l10n_ar_withholding.scale_119',
  name: 'Scale 119',
  lines: [
    { toAmount: 71000, percentage: 5 },
    { toAmount: 142000, percentage: 9 },
    { toAmount: 213000, percentage: 12 },
    { toAmount: 284000, percentage: 15 },
    { toAmount: 426000, percentage: 19 },
    { toAmount: 568000, percentage: 23 },
    { toAmount: 852000, percentage: 27 },
    { toAmount: 999999999, percentage: 31 },
  ],
};

/** Both shipped scales. */
export const AR_EARNINGS_SCALES: readonly EarningsScale[] = [NORMAL_SCALE, SCALE_119];

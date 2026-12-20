// Depreciation models of Odoo 20 l10n_pa as plain data.
// Source: odoo-old/addons/l10n_pa/data/template/account.depreciation.model-pa.csv:2-5
// (4 rows). Odoo loads them through the chart template; this module keeps the
// definitions and performs no ORM work.

/** One account.depreciation.model definition. */
export interface PaDepreciationModelRow {
  readonly xmlid: string;
  readonly method: 'linear';
  /** Number of years. */
  readonly methodNumber: number;
  /** Months per period: 12, i.e. one yearly period. */
  readonly methodPeriod: number;
  /** The CSV leaves the progress factor empty. */
  readonly methodProgressFactor: string | null;
}

/** The 4 depreciation models, in CSV order. */
export const PA_DEPRECIATION_MODELS: readonly PaDepreciationModelRow[] = [
  {
    xmlid: 'asset_3_year_linear',
    method: 'linear',
    methodNumber: 3,
    methodPeriod: 12,
    methodProgressFactor: null,
  },
  {
    xmlid: 'asset_5_year_linear',
    method: 'linear',
    methodNumber: 5,
    methodPeriod: 12,
    methodProgressFactor: null,
  },
  {
    xmlid: 'asset_10_year_linear',
    method: 'linear',
    methodNumber: 10,
    methodPeriod: 12,
    methodProgressFactor: null,
  },
  {
    xmlid: 'asset_30_year_linear',
    method: 'linear',
    methodNumber: 30,
    methodPeriod: 12,
    methodProgressFactor: null,
  },
];

/** Depreciation-model lookup by chart-template xmlid. */
export const PA_DEPRECIATION_MODELS_BY_XMLID: ReadonlyMap<string, PaDepreciationModelRow> = new Map(
  PA_DEPRECIATION_MODELS.map((row) => [row.xmlid, row]),
);

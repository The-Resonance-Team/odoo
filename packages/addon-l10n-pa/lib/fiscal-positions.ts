// Fiscal positions of Odoo 20 l10n_pa as plain data.
// Source: odoo-old/addons/l10n_pa/data/template/account.fiscal.position-pa.csv:2-4
// (3 rows). Odoo loads them through the chart template; this module keeps the
// definitions and performs no ORM work.

/** One account.fiscal.position definition. */
export interface PaFiscalPositionRow {
  readonly xmlid: string;
  readonly name: string;
  readonly nameEs: string;
  /** Country of the position; null when the CSV leaves `country_id` empty. */
  readonly countryCode: 'PA' | null;
  readonly autoApply: boolean;
  readonly sequence: number;
}

/** The 3 fiscal positions, in CSV order. */
export const PA_FISCAL_POSITIONS: readonly PaFiscalPositionRow[] = [
  {
    xmlid: 'fp_local',
    name: 'National',
    nameEs: 'Nacional',
    countryCode: 'PA',
    autoApply: true,
    sequence: 10,
  },
  {
    xmlid: 'fp_foreign',
    name: 'Foreign (Exports/Imports)',
    nameEs: 'Extranjero (Exportación/Importación)',
    countryCode: null,
    autoApply: true,
    sequence: 20,
  },
  {
    xmlid: 'fp_zona_franca',
    name: 'Free Zone (Colon Free Zone and others)',
    nameEs: 'Zona Franca (Zona Libre de Colón y otras)',
    countryCode: null,
    autoApply: false,
    sequence: 30,
  },
];

/** Fiscal-position lookup by chart-template xmlid. */
export const PA_FISCAL_POSITIONS_BY_XMLID: ReadonlyMap<string, PaFiscalPositionRow> = new Map(
  PA_FISCAL_POSITIONS.map((row) => [row.xmlid, row]),
);

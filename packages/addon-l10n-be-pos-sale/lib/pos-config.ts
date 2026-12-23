/**
 * Pure port of the `l10n_be_pos_sale` `pos.config._load_pos_data_read` override.
 *
 * Source: odoo-old/addons/l10n_be_pos_sale/models/pos_config.py:7-14 (Odoo 20).
 * `super()._load_pos_data_read(records, config)` and the ORM ref are replaced
 * by plain values: the caller passes the already-read records and the resolved
 * intra-community fiscal position, and gets back the records the override
 * would return.
 */
import { isBelgianCountryCode } from './intracom';

/** `account.fiscal.position`, reduced to `tax_ids.ids` (pos_config.py:13). */
export interface BeIntracomFiscalPosition {
  /** `tax_ids.ids`, in recordset order; empty when the position has no tax. */
  readonly taxIds: readonly number[];
}

/** The `pos.config._load_pos_data_read` inputs besides the read records. */
export interface BePosDataContext {
  /**
   * `self.env.company.country_id.code` (pos_config.py:10); null or undefined
   * when the company has no country.
   */
  readonly countryCode?: string | null;
  /**
   * `account.chart.template.with_company(company_id.root_id).sudo()
   * .ref('fiscal_position_template_3', False)` (pos_config.py:11); null or
   * undefined when the chart has no such record.
   */
  readonly intracomFiscalPosition?: BeIntracomFiscalPosition | null;
}

/** One entry of the POS data read result (Odoo reads a recordset into dicts). */
export type PosDataRecord = Readonly<Record<string, unknown>>;

/** A read record with the extra key pos_config.py:13 adds to the first entry. */
export type PosDataRecordWithIntracom = PosDataRecord & {
  readonly _intracom_tax_ids?: readonly number[];
};

/**
 * `PosConfig._load_pos_data_read` after `super()` (pos_config.py:8-14): when
 * the read returned records, the current company is Belgian and the
 * intra-community fiscal position exists, the first record gets
 * `_intracom_tax_ids` with that position's tax ids. Only the first record is
 * touched, and a position without tax stores an empty list.
 *
 * Odoo mutates `read_records` in place; the port returns a new array and a new
 * first record, leaving the input untouched.
 */
export function bePosDataReadRecords(
  readRecords: readonly PosDataRecord[],
  context: BePosDataContext,
): PosDataRecordWithIntracom[] {
  if (readRecords.length === 0) return [];
  if (!isBelgianCountryCode(context.countryCode)) return [...readRecords];
  const fiscalPosition = context.intracomFiscalPosition;
  if (!fiscalPosition) return [...readRecords];
  const [first, ...rest] = readRecords;
  const firstWithTaxes: PosDataRecordWithIntracom = {
    ...first,
    _intracom_tax_ids: [...fiscalPosition.taxIds],
  };
  return [firstWithTaxes, ...rest];
}

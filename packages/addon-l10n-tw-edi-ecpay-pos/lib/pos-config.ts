/**
 * POS data-loading decisions of the ECPay POS bridge.
 *
 * l10n_tw_edi_ecpay_pos/models/account_tax.py:9-14,
 * models/pos_config.py:9-31 and models/ir_ui_view.py:8-15. The recordset, the
 * `env.ref` lookup, access rights and the RPC that loads the data stay with
 * the caller.
 */

/** The res.company ECPay credentials `_is_ecpay_enabled` reads. */
export interface EcpayCompanyCredentials {
  readonly merchantId?: string | false | null;
  readonly hashKey?: string | false | null;
  readonly hashIv?: string | false | null;
}

/**
 * l10n_tw_edi_ecpay/models/res_company.py:14-17 `_is_ecpay_enabled`, called by
 * pos_config.py:11-14 `_compute_is_ecpay_enabled`: all three credentials are
 * set. Odoo's `sudo()` and the recordset are the caller's. The parent addon is
 * not a dependency of this package, so the decision is repeated here with the
 * same semantics.
 */
export function isEcpayEnabled(company: EcpayCompanyCredentials): boolean {
  return Boolean(company.merchantId && company.hashKey && company.hashIv);
}

/**
 * account_tax.py:9-14 `_load_pos_data_fields`: a TW fiscal country also loads
 * the tax type. Odoo checks `config.company_id.account_fiscal_country_id`,
 * and `result += [...]` mutates the list `super()` returned; this returns a
 * new list and leaves the input untouched.
 */
export function posDataFields(
  fields: readonly string[],
  fiscalCountryCode: string | false | null,
): string[] {
  const result = [...fields];
  if (fiscalCountryCode === 'TW') {
    result.push('l10n_tw_edi_tax_type');
  }
  return result;
}

/** One SQL partner row: Odoo's `(id,)` tuple, possibly with more columns. */
export type PartnerRow = readonly unknown[];

export interface LimitedPartnerInput {
  readonly fiscalCountryCode: string | false | null;
  /** The resolved `ecpay_default_walk_in_customer` id, or null when absent. */
  readonly walkInCustomerId: number | null;
}

/**
 * pos_config.py:16-23 `get_limited_partners_loading`: for a TW company the
 * walk-in customer is appended to the limited partner rows unless it is
 * already there. Odoo compares SQL row tuples, so only an exact one-column
 * `(id,)` row counts as loaded; a wider row containing the id does not.
 * Returns new rows and leaves the input untouched.
 */
export function limitedPartnerRows(
  rows: readonly PartnerRow[],
  input: LimitedPartnerInput,
): unknown[][] {
  const result: unknown[][] = rows.map((row) => [...row]);
  if (input.fiscalCountryCode === 'TW' && input.walkInCustomerId !== null) {
    const id = input.walkInCustomerId;
    if (!result.some((row) => row.length === 1 && row[0] === id)) {
      result.push([id]);
    }
  }
  return result;
}

/**
 * ir_ui_view.py:9-15 `_get_xml_ids_to_load`: the two ECPay receipt templates
 * are loaded with the other POS view templates. Returns a new list.
 */
export function xmlIdsToLoad(base: readonly string[]): string[] {
  return [
    ...base,
    'l10n_tw_edi_ecpay_pos.ecpay_certificate_receipt',
    'l10n_tw_edi_ecpay_pos.ecpay_transaction_receipt',
  ];
}

export interface PosConfigReadInput {
  readonly fiscalCountryCode: string | false | null;
  readonly walkInCustomerId: number | null;
}

/**
 * pos_config.py:25-31 `_load_pos_data_read`: the first config record also
 * carries `_tw_walk_in_customer` for a TW company; the id is `None` when the
 * xmlid is missing. Odoo mutates `read_records[0]` in place; this returns
 * shallow copies.
 */
export function posConfigReadValues(
  readRecords: readonly Readonly<Record<string, unknown>>[],
  input: PosConfigReadInput,
): Array<Record<string, unknown>> {
  const result = readRecords.map((record) => ({ ...record }));
  if (result.length > 0 && input.fiscalCountryCode === 'TW') {
    (result[0] as Record<string, unknown>)._tw_walk_in_customer = input.walkInCustomerId;
  }
  return result;
}

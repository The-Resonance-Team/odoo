// Pure fiscal-position selection and sequencing for l10n_ca.
//
// Two Odoo behaviors are ported:
//   - res.company._compute_domestic_fiscal_position_id
//     (addons/account/models/company.py:436-446)
//   - res.company._update_l10n_ca_fiscal_position
//     (addons/l10n_ca/models/res_company.py:15-23), called from write when
//     state_id changes (res_company.py:9-13)

/** The subset of an account.fiscal.position the decisions read. */
export interface CaFiscalPositionLike {
  readonly xmlid: string;
  /** `country_id.code`, or null when the position has no country. */
  readonly countryCode: string | null;
  /** `country_group_id.code` values, when the position has a country group. */
  readonly countryGroupCodes?: readonly string[];
  /** `state_ids` xmlids. */
  readonly stateXmlids: readonly string[];
  readonly sequence: number;
}

export interface CaDomesticFiscalPositionArgs {
  /** `account_fiscal_country_id.code`; null when no fiscal country is set. */
  readonly fiscalCountryCode: string | null;
  /** `account_fiscal_country_id.country_group_ids` codes. */
  readonly fiscalCountryGroupCodes?: readonly string[];
  readonly positions: readonly CaFiscalPositionLike[];
}

/**
 * The position Odoo would store in `domestic_fiscal_position_id`: positions of
 * the fiscal country (or countryless positions of one of its country groups),
 * ordered by sequence and then by the country sort key (a countryless position
 * sorts last on a sequence tie). Stable on the input order otherwise.
 */
export function domesticFiscalPosition(
  args: CaDomesticFiscalPositionArgs,
): CaFiscalPositionLike | null {
  const groupCodes = new Set(args.fiscalCountryGroupCodes ?? []);
  const eligible = args.positions.filter(
    (position) =>
      (args.fiscalCountryCode !== null && position.countryCode === args.fiscalCountryCode) ||
      // Odoo's first domain term is country_id = <fiscal country id>; with no
      // fiscal country that is country_id = False, so countryless positions
      // match, and the country-group term adds group members.
      (position.countryCode === null &&
        (args.fiscalCountryCode === null ||
          (position.countryGroupCodes ?? []).some((code) => groupCodes.has(code)))),
  );
  const ranked = eligible.map((position, index) => ({
    position,
    index,
    countryRank: position.countryCode === null ? Number.POSITIVE_INFINITY : 0,
  }));
  ranked.sort(
    (a, b) =>
      a.position.sequence - b.position.sequence ||
      a.countryRank - b.countryRank ||
      a.index - b.index,
  );
  return ranked[0]?.position ?? null;
}

/** One company's inputs to the l10n_ca state-change hook. */
export interface CaCompanyFiscalPositionState {
  /** Caller key (Odoo would use the company id); echoed in the updates. */
  readonly companyId: string;
  /** `company.root_id.chart_template`; the hook only acts on `ca_2023`. */
  readonly chartTemplate: string | null;
  /** `company.state_id` xmlid, e.g. `base.state_ca_on`; null when unset. */
  readonly stateXmlid: string | null;
  /** `company.fiscal_position_ids` in recordset order. */
  readonly fiscalPositions: readonly CaFiscalPositionLike[];
}

export interface CaFiscalPositionSequenceUpdate {
  readonly companyId: string;
  readonly fiscalPositionXmlid: string;
  readonly sequence: number;
}

/**
 * The sequence writes of `_update_l10n_ca_fiscal_position`: for each `ca_2023`
 * company, the first Canadian fiscal position covering its state gets
 * `min(Canadian sequences) - 1`, so it becomes the domestic one. Companies
 * with no Canadian position, or whose state matches none, are left untouched
 * (the branch case of tests/test_fiscal_position.py:25-34).
 */
export function localFiscalPositionSequenceUpdates(
  companies: readonly CaCompanyFiscalPositionState[],
): readonly CaFiscalPositionSequenceUpdate[] {
  const updates: CaFiscalPositionSequenceUpdate[] = [];
  for (const company of companies) {
    if (company.chartTemplate !== 'ca_2023') continue;
    const caPositions = company.fiscalPositions.filter((position) => position.countryCode === 'CA');
    const local = caPositions.find(
      (position) =>
        company.stateXmlid !== null && position.stateXmlids.includes(company.stateXmlid),
    );
    if (!local || caPositions.length === 0) continue;
    const minimum = Math.min(...caPositions.map((position) => position.sequence));
    updates.push({
      companyId: company.companyId,
      fiscalPositionXmlid: local.xmlid,
      sequence: minimum - 1,
    });
  }
  return updates;
}

/** Apply sequence updates to a position list (recordset write of the hook). */
export function applyFiscalPositionSequenceUpdates(
  positions: readonly CaFiscalPositionLike[],
  updates: readonly CaFiscalPositionSequenceUpdate[],
): readonly CaFiscalPositionLike[] {
  const byXmlid = new Map(updates.map((update) => [update.fiscalPositionXmlid, update.sequence]));
  return positions.map((position) => {
    const sequence = byXmlid.get(position.xmlid);
    return sequence === undefined ? position : { ...position, sequence };
  });
}

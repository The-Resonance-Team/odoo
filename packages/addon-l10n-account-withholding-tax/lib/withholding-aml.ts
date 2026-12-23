/**
 * The journal-item payload of withholding lines:
 * `account.withholding.line._prepare_withholding_amls_create_values`
 * (models/account_withholding_line.py:348-427).
 *
 * The tax computation, rounding and accounting data are `@odoo/pkg-tax`'s and
 * the tax-line aggregation is `addon-account`'s `computeMoveLineTaxLines`; this
 * module assembles the final create values (names, signs, partner, base
 * counterpart) from their results.
 */

import type {
  AnalyticDistribution,
  BaseLineWithDetails,
  OpaqueId,
  TaxRepGroupingKey,
} from '@odoo/pkg-tax';

/** Odoo's default translation: the msgid with `%(name)s` interpolation. */
export type WithholdingTranslate = (msgid: string, values: Record<string, unknown>) => string;

const defaultTranslate: WithholdingTranslate = (msgid, values) =>
  msgid.replace(/%\((\w+)\)s/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );

/**
 * One aggregated tax line, the shape `computeMoveLineTaxLines` returns in
 * `addon-account` (a subset of Odoo's `tax_lines_to_add` values).
 */
export interface WithholdingAmlTaxLine {
  /** `account.tax.name` or the manual name, already resolved. */
  readonly name: string | null;
  readonly amountCurrency: number;
  readonly balance: number;
  readonly groupingKey: TaxRepGroupingKey;
}

/** One base-line write-back, the shape `computeMoveLineTaxLines` returns. */
export interface WithholdingAmlBaseLineUpdate {
  readonly baseLineId: number;
  readonly taxTagIds: readonly OpaqueId[];
  readonly amountCurrency: number;
  readonly balance: number;
}

/** The grouping key of an aggregated base line (models/account_withholding_line.py:397-400). */
export interface WithholdingAmlBaseGroupingKey {
  readonly key: string;
  readonly partnerId: OpaqueId | null;
  readonly currencyId: number;
  readonly analyticDistribution: AnalyticDistribution | null;
  readonly accountId: OpaqueId | null;
  readonly taxIds: readonly number[];
  readonly taxTagIds: readonly OpaqueId[];
}

/** A tax journal item to create (models/account_withholding_line.py:381-388). */
export interface WithholdingAmlTaxValue {
  readonly kind: 'tax';
  readonly groupingKey: TaxRepGroupingKey;
  readonly name: string;
  readonly amountCurrency: number;
  readonly balance: number;
  readonly partnerId: number | null;
}

/** A withholding base or base counterpart journal item (models/account_withholding_line.py:407-425). */
export interface WithholdingAmlBaseValue {
  readonly kind: 'base' | 'counterpart';
  readonly groupingKey: WithholdingAmlBaseGroupingKey;
  readonly name: string;
  readonly amountCurrency: number;
  readonly balance: number;
  readonly partnerId: number | null;
  /** Odoo's grouping key has no analytic distribution on the counterpart. */
  readonly analyticDistribution: AnalyticDistribution | null;
}

export type WithholdingAmlValue = WithholdingAmlTaxValue | WithholdingAmlBaseValue;

/** Input of `prepareWithholdingAmlValues`. */
export interface PrepareWithholdingAmlValues {
  /** `tax_results['tax_lines_to_add']` of `_prepare_tax_lines`. */
  readonly taxLines: readonly WithholdingAmlTaxLine[];
  /** The accounted base lines (`addAccountingDataInBaseLinesTaxDetails` output). */
  readonly baseLines: readonly BaseLineWithDetails[];
  /** `tax_results['base_lines_to_update']`. */
  readonly baseLineUpdates: readonly WithholdingAmlBaseLineUpdate[];
  /** `self._get_comodel_partner().id`. */
  readonly partnerId: number | null;
  /** `base_line['record'].name` by base line id, joined in the base line names. */
  readonly recordNames?: ReadonlyMap<number, string | null>;
  /** Translation hook; defaults to the English source strings. */
  readonly translate?: WithholdingTranslate;
}

const distributionKey = (distribution: AnalyticDistribution | null): unknown =>
  distribution === null
    ? null
    : Object.entries(distribution).sort(([left], [right]) => (left < right ? -1 : 1));

function baseGroupingKey(
  baseLine: BaseLineWithDetails,
  taxTagIds: readonly OpaqueId[],
): WithholdingAmlBaseGroupingKey {
  const fields = {
    partnerId: baseLine.partnerId ?? null,
    currencyId: baseLine.currency.id,
    analyticDistribution: baseLine.analyticDistribution ?? null,
    accountId: baseLine.accountId ?? null,
    taxIds: baseLine.taxes.map((tax) => tax.id),
    taxTagIds,
  };
  return {
    ...fields,
    key: JSON.stringify([
      fields.partnerId,
      fields.currencyId,
      distributionKey(fields.analyticDistribution),
      fields.accountId,
      fields.taxIds,
      fields.taxTagIds,
    ]),
  };
}

/**
 * `_prepare_withholding_amls_create_values`
 * (models/account_withholding_line.py:348-427), from prepared tax lines and
 * base-line updates:
 * - every tax line is named `WH Tax: <name>` (or `WH Tax`) and its amounts
 *   are negated, with the comodel partner;
 * - base lines sharing a grouping key (partner, currency, analytic
 *   distribution, account, tax ids, tags) are aggregated by name and amount;
 * - each aggregate creates a `WH Base` line and its exact `WH Base
 *   Counterpart` (amounts negated, no analytic distribution).
 *
 * The sequence numbering step (assigning a name to unnamed lines) and the tax
 * computation feeding these values stay with the caller.
 */
export function prepareWithholdingAmlValues(
  values: PrepareWithholdingAmlValues,
): readonly WithholdingAmlValue[] {
  const translate = values.translate ?? defaultTranslate;
  const partnerId = values.partnerId;
  const result: WithholdingAmlValue[] = [];

  for (const taxLine of values.taxLines) {
    result.push({
      kind: 'tax',
      groupingKey: taxLine.groupingKey,
      name: taxLine.name
        ? translate('WH Tax: %(name)s', { name: taxLine.name })
        : translate('WH Tax', {}),
      amountCurrency: -taxLine.amountCurrency,
      balance: -taxLine.balance,
      partnerId,
    });
  }

  const baseLineById = new Map(values.baseLines.map((baseLine) => [baseLine.id, baseLine]));
  interface Aggregated {
    readonly groupingKey: WithholdingAmlBaseGroupingKey;
    readonly names: Set<string>;
    amountCurrency: number;
    balance: number;
  }
  const aggregated = new Map<string, Aggregated>();
  for (const update of values.baseLineUpdates) {
    const baseLine = baseLineById.get(update.baseLineId);
    if (!baseLine) throw new Error(`no base line ${update.baseLineId} for its tax update`);
    const groupingKey = baseGroupingKey(baseLine, update.taxTagIds);
    let entry = aggregated.get(groupingKey.key);
    if (!entry) {
      entry = { groupingKey, names: new Set(), amountCurrency: 0.0, balance: 0.0 };
      aggregated.set(groupingKey.key, entry);
    }
    const recordName = values.recordNames?.get(update.baseLineId);
    if (recordName) entry.names.add(recordName);
    entry.amountCurrency += update.amountCurrency;
    entry.balance += update.balance;
  }

  for (const { groupingKey, names, amountCurrency, balance } of aggregated.values()) {
    // Odoo's set of names has no order; joining it is only stable because a
    // grouping key usually holds one line. Insertion order is kept here.
    const joinedNames = [...names].join(', ');
    result.push({
      kind: 'base',
      groupingKey,
      name: joinedNames
        ? translate('WH Base: %(names)s', { names: joinedNames })
        : translate('WH Base', {}),
      amountCurrency,
      balance,
      partnerId,
      analyticDistribution: groupingKey.analyticDistribution,
    });
    result.push({
      kind: 'counterpart',
      groupingKey,
      name: joinedNames
        ? translate('WH Base Counterpart: %(names)s', { names: joinedNames })
        : translate('WH Base Counterpart', {}),
      amountCurrency: -amountCurrency,
      balance: -balance,
      partnerId,
      analyticDistribution: null,
    });
  }
  return result;
}

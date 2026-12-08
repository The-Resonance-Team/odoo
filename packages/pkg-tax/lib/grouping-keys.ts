// The accounting grouping keys of a base line and of one of its tax repartition lines
// (odoo-old/addons/account/models/account_tax.py:2341-2389), as `{ key, ...fields }` objects that
// `aggregateBaseLineTaxDetails` groups by `key`. Odoo's keys are dicts compared by value; `key` encodes
// every field (the analytic distribution with its entries sorted, like a dict compared by value).
//
// An id is falsy in Python when it is 0 or empty (an empty recordset's `.id` is False): `a.id or b` falls
// through for those, so `isTruthyId` and not `??` decides.

import type {
  AnalyticDistribution,
  BaseLineGroupingKey,
  BaseLineInput,
  BaseLineTaxData,
  TaxRepGroupingKey,
} from './document-types';
import type { OpaqueId } from './types';

export const isTruthyId = (id: OpaqueId | null | undefined): id is OpaqueId =>
  id !== null && id !== undefined && id !== 0 && id !== '';

const distributionKey = (distribution: AnalyticDistribution | null): unknown =>
  distribution === null ? null : Object.entries(distribution).sort(([a], [b]) => (a < b ? -1 : 1));

const orNull = (id: OpaqueId | null | undefined): OpaqueId | null => (isTruthyId(id) ? id : null);

const taxRepKey = (fields: Omit<TaxRepGroupingKey, 'key'>): string =>
  JSON.stringify([
    fields.taxRepartitionLineId,
    fields.partnerId,
    fields.currencyId,
    fields.groupTaxId,
    distributionKey(fields.analyticDistribution),
    fields.accountId,
    fields.taxIds,
    fields.taxTagIds,
    fields.keepZeroLine,
  ]);

/** `__keep_zero_line` is part of Odoo's grouping key until zero lines are removed. */
export function keepZeroLine(groupingKey: TaxRepGroupingKey): TaxRepGroupingKey {
  const fields = { ...groupingKey, keepZeroLine: true };
  return { ...fields, key: taxRepKey(fields) };
}

/** `_prepare_base_line_grouping_key`. */
export function prepareBaseLineGroupingKey(baseLine: BaseLineInput): BaseLineGroupingKey {
  const fields = {
    partnerId: orNull(baseLine.partnerId),
    currencyId: baseLine.currency.id,
    analyticDistribution: baseLine.analyticDistribution ?? null,
    accountId: orNull(baseLine.accountId),
    taxIds: baseLine.taxes.map((tax) => tax.id),
  };
  return {
    ...fields,
    key: JSON.stringify([
      fields.partnerId,
      fields.currencyId,
      distributionKey(fields.analyticDistribution),
      fields.accountId,
      fields.taxIds,
    ]),
  };
}

/** `_prepare_base_line_tax_repartition_grouping_key`. `account` is the account of the repartition line data. */
export function prepareBaseLineTaxRepartitionGroupingKey(
  baseLine: BaseLineInput,
  baseLineGroupingKey: BaseLineGroupingKey,
  taxData: Pick<BaseLineTaxData, 'tax' | 'groupTaxId'>,
  repData: {
    readonly rep: { readonly id: number | null; readonly useInTaxClosing: boolean };
    readonly account: OpaqueId | null;
    readonly taxes: readonly { readonly id: number }[];
    readonly taxTags: readonly OpaqueId[];
  },
): TaxRepGroupingKey {
  const fields = {
    taxRepartitionLineId: repData.rep.id,
    partnerId: orNull(baseLine.partnerId),
    currencyId: baseLine.currency.id,
    groupTaxId: taxData.groupTaxId,
    analyticDistribution:
      (taxData.tax.analytic ?? false) || !repData.rep.useInTaxClosing
        ? baseLineGroupingKey.analyticDistribution
        : null,
    accountId: isTruthyId(repData.account) ? repData.account : baseLineGroupingKey.accountId,
    taxIds: repData.taxes.map((tax) => tax.id),
    taxTagIds: repData.taxTags,
    keepZeroLine: false as const,
  };
  return {
    ...fields,
    key: taxRepKey(fields),
  };
}

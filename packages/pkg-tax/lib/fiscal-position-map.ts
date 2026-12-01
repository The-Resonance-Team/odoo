// Tax and account mapping of a fiscal position: `map_tax`, `map_account`, `_compute_tax_map` and
// `_compute_account_map` of account/models/partner.py:106-118 and :161-178. Pure functions over ids.
import type {
  AccountLineInput,
  DestTaxInput,
  FiscalPositionInput,
  MappedTaxInput,
} from './fiscal-position-types';
import type { OpaqueId } from './types';

/**
 * `map_tax`: the destination tax ids, first occurrence kept (`unique`). Without a position the taxes come
 * back unchanged (same order, duplicates kept). A tax missing from the map keeps itself when it has no
 * fiscal position or lists this one, and is dropped otherwise. Single hop.
 */
export function mapTax(
  fiscalPosition: Pick<FiscalPositionInput, 'id' | 'taxMap'> | null,
  taxes: readonly MappedTaxInput[],
): OpaqueId[] {
  if (!fiscalPosition) return taxes.map((tax) => tax.id);
  const result = new Set<OpaqueId>();
  for (const tax of taxes) {
    const mapped = fiscalPosition.taxMap.get(tax.id);
    const destinations =
      mapped ??
      (tax.fiscalPositionIds.length === 0 || tax.fiscalPositionIds.includes(fiscalPosition.id)
        ? [tax.id]
        : []);
    for (const id of destinations) result.add(id);
  }
  return [...result];
}

/** `map_account`: the destination account id; unmapped, empty (null) and position-less inputs map to themselves. */
export function mapAccount(
  fiscalPosition: Pick<FiscalPositionInput, 'accountMap'> | null,
  accountId: OpaqueId | null,
): OpaqueId | null {
  if (accountId === null) return null;
  return fiscalPosition?.accountMap.get(accountId) ?? accountId;
}

/** `_compute_tax_map`: for each destination tax in order, each of its originals gets the destination appended. */
export function computeTaxMap(destTaxes: readonly DestTaxInput[]): Map<OpaqueId, OpaqueId[]> {
  const taxMap = new Map<OpaqueId, OpaqueId[]>();
  for (const dest of destTaxes) {
    for (const source of dest.originalTaxIds) {
      const list = taxMap.get(source);
      if (list) list.push(dest.id);
      else taxMap.set(source, [dest.id]);
    }
  }
  return taxMap;
}

/** `_compute_account_map`: a dict comprehension over the lines, so a repeated source keeps the last destination. */
export function computeAccountMap(lines: readonly AccountLineInput[]): Map<OpaqueId, OpaqueId> {
  const accountMap = new Map<OpaqueId, OpaqueId>();
  for (const line of lines) accountMap.set(line.srcId, line.destId);
  return accountMap;
}

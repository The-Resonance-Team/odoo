// Group materialization for ADR 0011 rate versions, split from
// ./rate-version.ts to keep each module within the line limit. The public
// entry (rate-version.ts at the package root) re-exports this helper.

import {
  TaxRateVersionError,
  applyLeafVersion,
  insufficientShape,
  selectTaxRateVersion,
} from './rate-version';

import type { GroupTaxRateVersionInput, LeafTaxRateVersionInput } from './rate-version';
import type { GroupTaxInput } from './types';
/**
 * Applies the version in effect on `documentDate` to a group tax and to
 * each of its caller-supplied children: the group version is selected as
 * metadata (its persisted amount is inert and dropped), then every child
 * is materialized through the leaf path with that child's own version
 * list from `childVersionsById`. Returns a new `GroupTaxInput` with the
 * group's `id` and `sequence` unchanged, children in the supplied order,
 * each child's shared fields preserved and only its amount and calculation
 * type replaced by the version in effect. The supplied group and children
 * are not mutated, and no child or version row is invented: a child with
 * no (or an empty) version list fails the whole call with a `no_versions`
 * error naming the child, a null or non-object child fails closed with an
 * `insufficient_tax_shape` error naming its index, an uncovered date for
 * the group or any child errors with no fallback, and a nested group
 * child fails closed as in
 * the existing computation (`Nested group of taxes are not allowed`).
 *
 * Error precedence is deterministic: supplied group shape, then the
 * child-version map shape, then group version coverage, then children in
 * supplied order. If the version in effect is a leaf version, this helper
 * throws `insufficient_tax_shape`: only a group-shaped tax was supplied,
 * and the complete leaf configuration must be materialized by a database
 * adapter for the selected type.
 */
export function selectGroupTaxForDate(
  group: GroupTaxInput,
  versions: readonly GroupTaxRateVersionInput[],
  childVersionsById: ReadonlyMap<number, readonly LeafTaxRateVersionInput[]>,
  documentDate: string,
): GroupTaxInput {
  if (
    group === null ||
    typeof group !== 'object' ||
    group.amountType !== 'group' ||
    !Array.isArray(group.children)
  ) {
    const supplied = group as GroupTaxInput | null;
    throw insufficientShape(
      `tax ${supplied?.id}: this helper requires a group-shaped tax (amountType 'group' with children), but the supplied tax has amountType '${String(supplied?.amountType)}'; a database adapter must materialize the complete group shape for the selected type`,
    );
  }
  if (!(childVersionsById instanceof Map)) {
    throw new TaxRateVersionError(
      'invalid_version',
      'childVersionsById must be a ReadonlyMap from child tax id to its leaf rate versions',
    );
  }
  const selected = selectTaxRateVersion(versions, documentDate);
  if (selected.amountType !== 'group') {
    throw insufficientShape(
      `tax ${group.id}: the version in effect on ${documentDate} is a leaf ('${selected.amountType}') version, but only a group-shaped tax (children, no leaf configuration) was supplied to this helper; a database adapter must materialize the complete leaf configuration for the selected type instead of this helper inventing it`,
    );
  }
  const children = group.children.map((childTax, index) => {
    if (childTax === null || typeof childTax !== 'object') {
      throw insufficientShape(
        `group ${group.id}: child at index ${index} is not a tax object (got ${childTax === null ? 'null' : typeof childTax}); a group child must be a leaf tax object supplied by the caller`,
      );
    }
    if (childTax.amountType === 'group') {
      throw insufficientShape(
        `tax ${childTax.id}: nested group of taxes are not allowed as a child of group ${group.id}; a group child must be a leaf tax`,
      );
    }
    const childVersionList = childVersionsById.get(childTax.id);
    if (!childVersionList || childVersionList.length === 0) {
      throw new TaxRateVersionError(
        'no_versions',
        `no tax rate versions were provided for child tax ${childTax.id} of group ${group.id}`,
      );
    }
    return applyLeafVersion(childTax, childVersionList, documentDate);
  });
  return { id: group.id, sequence: group.sequence, amountType: 'group', children };
}

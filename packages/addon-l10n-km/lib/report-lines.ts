import type { KmReportExpression, KmReportFoldability } from './report-types';

/** The pure computes of `account.report.line` (account_report.py:490-510). */

/**
 * Odoo's `_compute_foldability` for a line with no explicit foldability and
 * no groupby (account_report.py:490-502): children unfold, an aggregation or
 * external expression never unfolds, anything else unfolds.
 */
export function computeFoldability(
  expressions: readonly Pick<KmReportExpression, 'engine'>[],
  hasChildren: boolean,
  hasGroupby = false,
): KmReportFoldability {
  if (hasChildren) return 'always_unfolded';
  if (hasGroupby && expressions.every((e) => e.engine !== 'aggregation' && e.engine !== 'external'))
    return 'foldable';
  if (expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external'))
    return 'never_unfolded';
  return 'always_unfolded';
}

/**
 * `_compute_hierarchy_level` (account_report.py:503-510): a line without a
 * parent is level 1, a child of a level-0 line gains 3, any other child 2.
 */
export function computeHierarchyLevel(parentLevel: number | null): number {
  if (parentLevel === null) return 1;
  return parentLevel + (parentLevel === 0 ? 3 : 2);
}

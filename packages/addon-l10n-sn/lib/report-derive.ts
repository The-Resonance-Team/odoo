import type { SnReportFoldability } from './report-types';

/**
 * `_compute_hierarchy_level` (account_report.py:468-475): a root line is 1,
 * a child of a root line is 4 and every deeper child adds 2.
 */
export function computeHierarchyLevel(parentLevel: number | null): number {
  if (parentLevel === null) return 1;
  return parentLevel + (parentLevel === 1 ? 3 : 2);
}

/**
 * `_compute_foldability` (account_report.py:490-502) for a line with no
 * groupby: a line with children is always unfolded, otherwise an aggregation
 * or external expression makes it never unfolded, and everything else is
 * always unfolded.
 */
export function computeFoldability(
  hasChildren: boolean,
  engines: readonly string[],
): SnReportFoldability {
  if (hasChildren) return 'always_unfolded';
  if (engines.some((engine) => engine === 'aggregation' || engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}

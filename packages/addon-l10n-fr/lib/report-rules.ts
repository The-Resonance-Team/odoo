/**
 * Pure rules of an `account.report.line`, ported from Odoo 20
 * addons/account/models/account_report.py:
 * - `_compute_hierarchy_level` (:468-475)
 * - `_compute_foldability` (:490-502)
 */
import type { FrReportFoldability } from './tax-report';

export interface FrHierarchyInput {
  /** The parent line's final level, or null for a root line. */
  readonly parentLevel: number | null;
  /** The XML `hierarchy_level` value, when the data sets one. */
  readonly explicit?: number | null;
}

/** Root 1; child of level 0 +3; otherwise +2; an explicit XML value wins. */
export function reportLineHierarchyLevel(input: FrHierarchyInput): number {
  if (input.explicit !== null && input.explicit !== undefined) return input.explicit;
  if (input.parentLevel === null) return 1;
  return input.parentLevel + (input.parentLevel === 0 ? 3 : 2);
}

export interface FrFoldabilityInput {
  readonly hasChildren: boolean;
  readonly engines: readonly string[];
  /** Whether the line or its report declares a groupby. */
  readonly hasGroupby?: boolean;
}

/** Children always unfold; groupby-only lines fold; aggregation/external lines never fold. */
export function reportLineFoldability(input: FrFoldabilityInput): FrReportFoldability {
  const hasComparison = input.engines.some(
    (engine) => engine === 'aggregation' || engine === 'external',
  );
  if (input.hasChildren) return 'always_unfolded';
  if (input.hasGroupby && !hasComparison) return 'foldable';
  if (hasComparison) return 'never_unfolded';
  return 'always_unfolded';
}

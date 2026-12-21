// Pure line-shape rules of Odoo 20 account.report.line.
// Source: odoo-old/addons/account/models/account_report.py:468-475
// (_compute_hierarchy_level) and :490-502 (_compute_foldability).

export type BgReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface BgFoldabilityInput {
  readonly hasChildren: boolean;
  /** Whether the line, user or report sets a groupby (none in the BG report). */
  readonly hasGroupby?: boolean;
  /** The engines of the line's expressions, in any order. */
  readonly engines: readonly string[];
}

/**
 * _compute_foldability (account_report.py:490-502) for one line: children
 * always unfold; with a groupby and no aggregation/external expression it is
 * foldable; any aggregation/external expression never unfolds; otherwise
 * always unfolded. An explicitly set XML foldability would win in Odoo
 * (`if line.foldability: continue`); the BG report sets none.
 */
export function computeFoldability(input: BgFoldabilityInput): BgReportFoldability {
  if (input.hasChildren) return 'always_unfolded';
  const aggregates = input.engines.some(
    (engine) => engine === 'aggregation' || engine === 'external',
  );
  if ((input.hasGroupby ?? false) && !aggregates) return 'foldable';
  if (aggregates) return 'never_unfolded';
  return 'always_unfolded';
}

/**
 * _compute_hierarchy_level (account_report.py:468-475): an explicit XML value
 * (the field is readonly=False) wins; otherwise a root is 1 and a child is
 * parent + 3 when the parent is 0, else parent + 2.
 */
export function computeHierarchyLevel(declared: number | null, parentLevel: number | null): number {
  if (declared !== null) return declared;
  if (parentLevel === null) return 1;
  return parentLevel + (parentLevel === 0 ? 3 : 2);
}

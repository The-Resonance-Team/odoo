// Pure ports of Odoo 20 mrp.bom line-count computes.
// Source: odoo-old/addons/mrp/models/mrp_bom.py.
// Recordsets, the ORM cache and field assignment stay in the caller.

export interface ComponentCountInput {
  /** mrp.bom.id; null for a new record (Odoo's falsy NewId). */
  readonly bomId: bigint | null;
  /** bom._origin.component_count, read only for a new record. */
  readonly originComponentCount: number;
  /** len(bom.bom_line_ids). */
  readonly bomLineCount: number;
}

/**
 * _compute_component_count (mrp_bom.py:108-114): a saved BOM counts its lines;
 * a new record keeps the value of its origin.
 */
export function computeComponentCount(input: ComponentCountInput): number {
  if (input.bomId === null) return input.originComponentCount;
  return input.bomLineCount;
}

export interface ExplodedBomLine {
  /** mrp.bom.line.id. */
  readonly id: bigint;
  /** mrp.bom.line.child_bom_id: the BOM found for the component, null when none. */
  readonly childBomId: bigint | null;
  /** mrp.bom.line.child_line_ids: the child BOM's lines, in their order. */
  readonly childLines?: readonly ExplodedBomLine[];
}

export interface ExplodedBomData {
  readonly explodedBomLineIds: bigint[];
  readonly subassemblyCount: number;
}

/**
 * _get_exploded_bom_data (mrp_bom.py:512-529): depth-first in hierarchy order,
 * counting every line whose component has a BOM as a subassembly, even when
 * that BOM has no lines.
 */
export function explodeBomLines(lines: readonly ExplodedBomLine[]): ExplodedBomData {
  const explodedBomLineIds: bigint[] = [];
  let subassemblyCount = 0;

  const traverse = (line: ExplodedBomLine): void => {
    explodedBomLineIds.push(line.id);
    if (line.childBomId !== null) {
      subassemblyCount += 1;
      for (const child of line.childLines ?? []) traverse(child);
    }
  };

  for (const line of lines) traverse(line);
  return { explodedBomLineIds, subassemblyCount };
}

export interface SubassemblyCountInput {
  /** mrp.bom.id; null for a new record. */
  readonly bomId: bigint | null;
  /** bom._origin.subassembly_count. */
  readonly originSubassemblyCount: number;
  /** bom.bom_line_ids with their resolved child BOM lines. */
  readonly lines: readonly ExplodedBomLine[];
}

/** _compute_subassembly_count (mrp_bom.py:116-123). */
export function computeSubassemblyCount(input: SubassemblyCountInput): number {
  if (input.bomId === null) return input.originSubassemblyCount;
  return explodeBomLines(input.lines).subassemblyCount;
}

/** _compute_operation_count (mrp_bom.py:349-353): len(bom.operation_ids). */
export function computeOperationCount(operationIds: readonly bigint[]): number {
  return operationIds.length;
}

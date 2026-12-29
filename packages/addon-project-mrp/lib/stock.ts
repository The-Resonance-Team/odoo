// Pure port of Odoo 20 project_mrp stock extensions.
// Source: odoo-old/addons/project_mrp/models/stock.py (pinned 67611077d3ee)
//   StockRule._prepare_mo_vals             :9-13
//   StockMove._prepare_procurement_values :19-24
// The super() values are the caller's base dicts; the port adds the project.

export interface ProductionProjectRef {
  /** mrp.production.project_id; null when the production has no project. */
  readonly projectId: bigint | null;
}

/**
 * StockRule._prepare_mo_vals (stock.py:9-13): the manufacturing order values
 * keep the project of the procurement values when one is set. Odoo's
 * `values.get('project_id')` is falsy for an empty many2one, so null and
 * undefined leave the values without a project.
 */
export function computeMoProjectValues<T extends Record<string, unknown>>(
  moValues: T,
  procurementProjectId: bigint | null | undefined,
): T & { project_id?: bigint } {
  if (!procurementProjectId) {
    return { ...moValues };
  }
  return { ...moValues, project_id: procurementProjectId };
}

/**
 * StockMove._prepare_procurement_values (stock.py:19-24): when the productions
 * of the move's production group share exactly one project, the replenishment
 * procurement carries it. `production_ids.project_id` is a recordset: empty
 * many2ones are skipped and duplicate projects collapse, so only the number of
 * distinct non-null ids matters.
 */
export function computeProcurementProjectValues<T extends Record<string, unknown>>(
  procurementValues: T,
  productions: readonly ProductionProjectRef[],
): T & { project_id?: bigint } {
  const projectIds = new Set<bigint>();
  for (const production of productions) {
    if (production.projectId !== null) {
      projectIds.add(production.projectId);
    }
  }
  const [onlyProjectId] = projectIds;
  if (projectIds.size !== 1 || onlyProjectId === undefined) {
    return { ...procurementValues };
  }
  return { ...procurementValues, project_id: onlyProjectId };
}

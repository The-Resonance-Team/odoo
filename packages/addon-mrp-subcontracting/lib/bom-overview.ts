// Pure port of the mrp_subcontracting JavaScript components.
// Sources: odoo-old/addons/mrp_subcontracting/static/src/components/ and
// static/src/subcontracting_portal/ (pinned 67611077d3ee). The Owl components,
// services, registries and assets stay with the caller; these are the pure
// getters and helpers.

export interface BomOverviewNode {
  /** The route type of the BoM data, e.g. 'subcontract'. */
  readonly routeType?: string;
  readonly components?: readonly BomOverviewNode[];
}

/**
 * BomOverviewTable._hasSubcontractBom (bom_overview_table/mrp_bom_overview_table.js:10-19):
 * a subcontract route, or any component deep down, marks the table.
 */
export function hasSubcontractBom(data: BomOverviewNode): boolean {
  if (data.routeType === 'subcontract') return true;
  return (data.components ?? []).some((component) => hasSubcontractBom(component));
}

/**
 * MoOverview.totalColspan (mo_overview/mrp_mo_overview.js:13-20): a
 * subcontracting summary adds one availability column.
 */
export function totalColspan(
  base: number,
  showAvailabilities: boolean,
  isSubcontract: boolean,
): number {
  return showAvailabilities && isSubcontract ? base + 1 : base;
}

/** MoOverview.is_subcontract (mo_overview/mrp_mo_overview.js:10-12). */
export function isSubcontractSummary(summary: { readonly isSubcontract?: boolean }): boolean {
  return Boolean(summary.isSubcontract);
}

/**
 * MoOverview.getManufacturingData (mo_overview/mrp_mo_overview.js:5-8): the
 * subcontractor availabilities option follows the summary.
 */
export function showSubcontractorAvailabilities(isSubcontract: boolean): boolean {
  return isSubcontract;
}

/**
 * SMLX2ManyField.quantListViewShowOnHandOnly
 * (stock_move_line_x2_many_field.js:6-10): the subcontracting context shows
 * every quant, not only the on-hand ones.
 */
export function quantListViewShowOnHandOnly(
  context: { readonly mrpSubcontracting?: boolean },
  base: boolean,
): boolean {
  return context.mrpSubcontracting ? false : base;
}

/** Services removed before starting the subcontracting portal web client. */
export const SERVICES_TO_REMOVE = ['menu'] as const;

/**
 * removeServices (subcontracting_portal/main.js:19-25): only registered
 * services are removed, so a missing one is not an error.
 */
export function servicesToRemove(registeredServices: readonly string[]): string[] {
  return SERVICES_TO_REMOVE.filter((service) => registeredServices.includes(service));
}

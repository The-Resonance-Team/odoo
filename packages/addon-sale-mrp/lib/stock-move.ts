// Pure ports of the sale_mrp extensions of stock.move.
// Source: odoo-old/addons/sale_mrp/models/stock_move.py:8-31.
// ORM reads and writes stay in the caller.

export interface KitPackagingUomInput {
  /** move.bom_line_id.bom_id.type, null when there is no BoM line. */
  readonly bomType: string | null;
  /** move.uom_id. */
  readonly uomId: bigint;
  /** The packaging UoM computed by stock's super(). */
  readonly basePackagingUomId: bigint | null;
}

/**
 * _compute_packaging_uom_id: a component of a kit keeps its own UoM as
 * packaging UoM instead of the converted one.
 */
export function computeKitPackagingUomId(input: KitPackagingUomInput): bigint | null {
  if (input.bomType === 'phantom') return input.uomId;
  return input.basePackagingUomId;
}

export interface SourceDocumentInput {
  readonly productionId: bigint | null;
  readonly rawMaterialProductionId: bigint | null;
  readonly baseDocumentId: bigint | null;
}

/**
 * _get_source_document: a production (finished or raw material side) wins
 * over the document stock resolves.
 */
export function selectSourceDocumentId(input: SourceDocumentInput): bigint | null {
  return input.productionId ?? input.rawMaterialProductionId ?? input.baseDocumentId;
}

export type AnalyticDistribution = Readonly<Record<string, number>>;

export interface ProcurementAnalyticInput {
  /** raw_material_production_id.sale_line_id.analytic_distribution. */
  readonly saleLineDistribution: AnalyticDistribution | null;
  /** res['analytic_distribution'] already set by super(). */
  readonly procurementDistribution: AnalyticDistribution | null;
}

/**
 * _prepare_procurement_values: the origin sale line's analytic distribution
 * fills the procurement values only when they have none, and only when it is
 * non-empty.
 */
export function selectProcurementAnalyticDistribution(
  input: ProcurementAnalyticInput,
): AnalyticDistribution | null {
  const hasProcurement =
    input.procurementDistribution !== null && Object.keys(input.procurementDistribution).length > 0;
  if (hasProcurement) return input.procurementDistribution;
  if (input.saleLineDistribution === null) return input.procurementDistribution;
  if (Object.keys(input.saleLineDistribution).length === 0) {
    return input.procurementDistribution;
  }
  return input.saleLineDistribution;
}

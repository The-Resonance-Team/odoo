import { pythonSum } from '@odoo/pkg-tax/python-sum';

/** A sale.order.line row the estimated-cost compute reads. */
export interface SaleOrderLineMarginInput {
  /** line.purchase_price (company currency, per unit). */
  readonly purchasePrice: number;
  /** line.product_uom_qty. */
  readonly productUomQty: number;
  /** line.price_subtotal (untaxed total). */
  readonly priceSubtotal: number;
}

export interface ProjectEstimatedCostValues {
  readonly estimatedCost: number;
  /** Percentage of sold revenue consumed by estimated cost (0-100+). */
  readonly estimatedCostRatio: number;
}

/**
 * The per-model domain passed to project._fetch_sale_order_items by the compute
 * and the action: only sale order lines whose linked task is not closed.
 * (sale_project_margin/models/project_project.py:12,28)
 */
export const OPEN_TASK_SALE_ORDER_ITEMS_DOMAIN = {
  'project.task': [['is_closed', '=', false] as const],
} as const;

/**
 * _compute_estimated_cost (project_project.py:10-15): sum the estimated cost
 * (purchase_price * product_uom_qty) and the sold subtotal over the project's
 * sale order items, then ratio = 100 * (estimated_cost / total_sold) when the
 * sold total is non-zero, else 0.0.
 *
 * The ORM fetch (project._fetch_sale_order_items with the open-task domain) is
 * the caller's; this function is the pure arithmetic over the resulting lines.
 */
export function computeEstimatedCost(
  lines: readonly SaleOrderLineMarginInput[],
): ProjectEstimatedCostValues {
  const totalSold = pythonSum(lines.map((line) => line.priceSubtotal));
  const estimatedCost = pythonSum(lines.map((line) => line.purchasePrice * line.productUomQty));
  const estimatedCostRatio = totalSold ? 100 * (estimatedCost / totalSold) : 0.0;
  return { estimatedCost, estimatedCostRatio };
}

/** The XML id of the forecast-margin action this addon opens. */
export const FORECAST_MARGIN_ACTION_XMLID = 'sale_project_margin.action_project_forecast_margin';

export interface EstimatedMarginActionInput {
  /** self.name. */
  readonly projectName: string;
  /** The ids of the sale.order.line rows returned by _fetch_sale_order_items. */
  readonly saleOrderLineIds: readonly bigint[];
  /** self.env.context.get('from_embedded_action', False). */
  readonly fromEmbeddedAction: boolean;
}

export interface EstimatedMarginActionPatch {
  readonly display_name: string;
  readonly domain: readonly [['id', 'in', readonly bigint[]]];
  readonly context: {
    readonly from_embedded_action: boolean;
    readonly search_default_filter_order_date: boolean;
  };
}

/**
 * action_estimated_margin (project_project.py:17-29): the patch applied to the
 * `sale_project_margin.action_project_forecast_margin` window action. The base
 * action read (_for_xml_id) and the sale-line fetch (_fetch_sale_order_items
 * with OPEN_TASK_SALE_ORDER_ITEMS_DOMAIN) are the caller's; this function
 * decides the display name, the domain and the context.
 */
export function computeEstimatedMarginAction(
  input: EstimatedMarginActionInput,
): EstimatedMarginActionPatch {
  return {
    display_name: `${input.projectName}'s Forecast Margins`,
    domain: [['id', 'in', [...input.saleOrderLineIds]]],
    context: {
      from_embedded_action: input.fromEmbeddedAction,
      search_default_filter_order_date: !input.fromEmbeddedAction,
    },
  };
}

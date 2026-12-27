// Odoo 20 source: odoo-old/addons/sale_project_margin/models/project_project.py
// (_compute_estimated_cost and action_estimated_margin). No Odoo test covers
// this addon; the expected values follow the compute and action source.
import { describe, expect, test } from 'bun:test';

import {
  computeEstimatedCost,
  computeEstimatedMarginAction,
  FORECAST_MARGIN_ACTION_XMLID,
  OPEN_TASK_SALE_ORDER_ITEMS_DOMAIN,
} from '../index';

describe('computeEstimatedCost (project_project.py:10-15)', () => {
  test('sums purchase cost and sold subtotal and returns the ratio percent', () => {
    expect(
      computeEstimatedCost([
        { purchasePrice: 10, productUomQty: 2, priceSubtotal: 50 },
        { purchasePrice: 5, productUomQty: 4, priceSubtotal: 50 },
      ]),
    ).toEqual({ estimatedCost: 40, estimatedCostRatio: 40 });
  });

  test('ratio is 0 when there is no sold revenue (division guarded)', () => {
    expect(
      computeEstimatedCost([{ purchasePrice: 10, productUomQty: 2, priceSubtotal: 0 }]),
    ).toEqual({ estimatedCost: 20, estimatedCostRatio: 0 });
  });

  test('no sale order lines yields zero cost and zero ratio', () => {
    expect(computeEstimatedCost([])).toEqual({ estimatedCost: 0, estimatedCostRatio: 0 });
  });

  test('negative subtotals keep the Python truthy guard (ratio computed)', () => {
    // total_sold is -100 (truthy in Python), so ratio is 100 * (20 / -100).
    expect(
      computeEstimatedCost([{ purchasePrice: 10, productUomQty: 2, priceSubtotal: -100 }]),
    ).toEqual({ estimatedCost: 20, estimatedCostRatio: -20 });
  });

  test('uses compensated float sum for the totals', () => {
    // pythonSum (CPython 3.12 fsum) keeps the 0.1 + 0.2 centesimal stable.
    expect(
      computeEstimatedCost([
        { purchasePrice: 0.1, productUomQty: 1, priceSubtotal: 0.1 },
        { purchasePrice: 0.2, productUomQty: 1, priceSubtotal: 0.2 },
      ]),
    ).toEqual({ estimatedCost: 0.30000000000000004, estimatedCostRatio: 100 });
  });
});

describe('computeEstimatedMarginAction (project_project.py:17-29)', () => {
  test('builds the display name, domain and context from the project and lines', () => {
    expect(
      computeEstimatedMarginAction({
        projectName: 'My Project',
        saleOrderLineIds: [1n, 2n],
        fromEmbeddedAction: false,
      }),
    ).toEqual({
      display_name: "My Project's Forecast Margins",
      domain: [['id', 'in', [1n, 2n]]],
      context: {
        from_embedded_action: false,
        search_default_filter_order_date: true,
      },
    });
  });

  test('from an embedded action the order-date default filter is disabled', () => {
    expect(
      computeEstimatedMarginAction({
        projectName: 'P',
        saleOrderLineIds: [5n],
        fromEmbeddedAction: true,
      }),
    ).toEqual({
      display_name: "P's Forecast Margins",
      domain: [['id', 'in', [5n]]],
      context: {
        from_embedded_action: true,
        search_default_filter_order_date: false,
      },
    });
  });

  test('no sale order lines yields an empty domain id list', () => {
    expect(
      computeEstimatedMarginAction({
        projectName: 'Empty',
        saleOrderLineIds: [],
        fromEmbeddedAction: false,
      }).domain,
    ).toEqual([['id', 'in', []]]);
  });

  test('the sale-line ids are copied, not aliased', () => {
    const ids = [1n, 2n];
    const action = computeEstimatedMarginAction({
      projectName: 'P',
      saleOrderLineIds: ids,
      fromEmbeddedAction: false,
    });
    expect(action.domain[0][2]).toEqual([1n, 2n]);
    expect(action.domain[0][2]).not.toBe(ids);
  });
});

describe('constants', () => {
  test('open-task domain matches the addon fetch filter', () => {
    expect(OPEN_TASK_SALE_ORDER_ITEMS_DOMAIN).toEqual({
      'project.task': [['is_closed', '=', false]],
    });
  });

  test('forecast margin action xmlid matches the addon action', () => {
    expect(FORECAST_MARGIN_ACTION_XMLID).toBe('sale_project_margin.action_project_forecast_margin');
  });
});

// Pure port of the Odoo 20 project_stock stock.picking extension.
// Source: odoo-old/addons/project_stock/models/stock_picking.py (pinned
// 67611077d3ee)
//   project_id field :8
// The field storage and the many2one itself stay in the caller; only the
// domain is ported.

import type { DomainLeaf } from '@odoo/addon-project';

/**
 * `project_id` domain (stock_picking.py:8): a picking links to a project,
 * never to a project template (`[('is_template', '=', False)]`). A fresh
 * array is returned so a caller cannot mutate shared state.
 */
export function getProjectPickingDomain(): DomainLeaf[] {
  return [{ field: 'is_template', operator: '=', value: false }];
}

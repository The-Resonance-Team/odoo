// Pure port of Odoo 20 project_purchase purchase.order extension.
// Source: odoo-old/addons/project_purchase/models/purchase_order.py
// (pinned 67611077d3ee)
//   project_id field :9
// The many2one storage is out of scope; its domain is a pure value.

import type { DomainLeaf } from '@odoo/addon-project';

/**
 * `project_id` domain (purchase_order.py:9): a purchase order links to a
 * project, never to a project template. Odoo's domain list becomes
 * `DomainLeaf` objects; ORM evaluation stays in the caller.
 */
export function getPurchaseOrderProjectDomain(): DomainLeaf[] {
  return [{ field: 'is_template', operator: '=', value: false }];
}

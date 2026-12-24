// Pure port of the project.project domain shared by the mrp.bom and
// mrp.production project_id fields.
// Source: odoo-old/addons/project_mrp/models/mrp_bom.py:9 and
//         odoo-old/addons/project_mrp/models/mrp_production.py:9 (pinned
//         67611077d3ee).
// The many2one fields themselves (storage, compute wiring, readonly) stay in
// the ORM: only the domain decision they carry is ported.

import type { DomainLeaf } from '@odoo/addon-project';

/**
 * The `project_id` domain `[('is_template', '=', False)]` (mrp_bom.py:9,
 * mrp_production.py:9): a bill of materials or a manufacturing order links to
 * a real project, never to a project template.
 */
export function getProjectDomain(): DomainLeaf[] {
  return [{ field: 'is_template', operator: '=', value: false }];
}

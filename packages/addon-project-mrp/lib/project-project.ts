// Pure port of Odoo 20 project_mrp project.project extensions.
// Source: odoo-old/addons/project_mrp/models/project_project.py (pinned
// 67611077d3ee)
//   _compute_bom_count         :12-20
//   _compute_production_count  :22-30
//   action_view_mrp_bom        :32-41
//   action_view_mrp_production :43-52
// The _read_group and search calls are the caller's: already-grouped rows and
// the ids they matched arrive as plain values.

import type { DomainLeaf } from '@odoo/addon-project';

export interface ProjectCountRow {
  /** The grouped project_id. */
  readonly projectId: bigint;
  /** The grouped __count. */
  readonly count: number;
}

/**
 * _compute_bom_count (project_project.py:12-20) and _compute_production_count
 * (:22-30): both group mrp.bom or mrp.production by project_id with __count
 * and assign the count per project. Odoo's `dict(_read_group(...)).get(project)`
 * returns None for a project without a row, stored as 0 on the integer field;
 * the port returns 0 for every requested project.
 */
export function computeProjectCounts(
  projectIds: readonly bigint[],
  rows: readonly ProjectCountRow[],
): Map<bigint, number> {
  const counts = new Map<bigint, number>(projectIds.map((projectId) => [projectId, 0]));
  for (const row of rows) {
    if (counts.has(row.projectId)) {
      counts.set(row.projectId, row.count);
    }
  }
  return counts;
}

export interface ProjectRecordActionInput {
  /** The action record from _for_xml_id (mrp.mrp_bom_form_action or mrp.mrp_production_action). */
  readonly action: Readonly<Record<string, unknown>>;
  /** self.id. */
  readonly projectId: bigint;
  /** The ids matched by the project_id search, in search order. */
  readonly recordIds: readonly bigint[];
  /** env.context.get('from_embedded_action', False). */
  readonly fromEmbeddedAction: boolean;
}

export interface ProjectRecordActionValues extends Readonly<Record<string, unknown>> {
  readonly domain: readonly DomainLeaf[];
  readonly context: Readonly<Record<string, unknown>>;
  /** Forced to the single record's form view; absent unless applied. */
  readonly views?: readonly (readonly [false, 'form'])[];
  /** The single record; absent unless the form view is forced. */
  readonly res_id?: bigint;
}

/**
 * The shared body of action_view_mrp_bom (:32-41) and
 * action_view_mrp_production (:43-52): the base action restricted to the
 * project's records with the given context. Odoo assigns the context (it does
 * not merge it into the base one) and, outside an embedded action with exactly
 * one record, forces that record's form view. The searches stay in the caller.
 */
function buildProjectRecordAction(
  input: ProjectRecordActionInput,
  context: Readonly<Record<string, unknown>>,
): ProjectRecordActionValues {
  const values: ProjectRecordActionValues = {
    ...input.action,
    domain: [{ field: 'project_id', operator: '=', value: input.projectId }],
    context,
  };
  if (!input.fromEmbeddedAction && input.recordIds.length === 1) {
    return { ...values, views: [[false, 'form']], res_id: input.recordIds[0] };
  }
  return values;
}

/**
 * action_view_mrp_bom (project_project.py:32-41): the BoM action restricted to
 * the project, with the project prefilled.
 */
export function buildBomAction(input: ProjectRecordActionInput): ProjectRecordActionValues {
  return buildProjectRecordAction(input, { default_project_id: input.projectId });
}

/**
 * action_view_mrp_production (project_project.py:43-52): the manufacturing
 * orders action restricted to the project, with the project prefilled and
 * 'from_project_action' set so the project compute keeps it.
 */
export function buildProductionAction(input: ProjectRecordActionInput): ProjectRecordActionValues {
  return buildProjectRecordAction(input, {
    default_project_id: input.projectId,
    from_project_action: true,
  });
}

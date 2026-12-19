// action_view_project_ids (odoo-old/addons/crm_sale_project/models/crm_lead.py:85-101)
// and _prepare_opportunity_quotation_context (:103-110).
//
// The actions and views the methods read are data: the tasks action of
// project.project.action_view_tasks and project.open_view_project_all are not
// ported. These functions decide the branch, the domain and the context.

import type { ProjectCreateContext } from './project-create-context';

export type ProjectActionDomainLeaf =
  | readonly ['lead_id', '=', bigint]
  | readonly ['id', 'in', readonly bigint[]];

/** The domain literal ['|', ('lead_id', '=', id), ('id', 'in', ids)] (:94-98). */
export type ProjectActionDomain = readonly ['|', ProjectActionDomainLeaf, ProjectActionDomainLeaf];

export interface ProjectViewActionInput {
  /** self.project_count, the compute of lib/project-counts.ts. */
  readonly projectCount: number;
  /** self.project_ids, in recordset order. */
  readonly projectIds: readonly bigint[];
  readonly createContext: ProjectCreateContext;
}

/**
 * The action_view_project_ids branch (:88-101): one project opens its tasks
 * action with the lead context merged in (:88-90); otherwise the project list
 * action is narrowed to the lead's projects and gets the lead context
 * (:92-100). The tasks action itself is the caller's, so the port returns the
 * project id and the context to update into it.
 */
export type ProjectViewAction =
  | {
      readonly kind: 'tasks';
      readonly projectId: bigint;
      readonly context: ProjectCreateContext;
    }
  | {
      readonly kind: 'project-list';
      readonly domain: ProjectActionDomain;
      readonly context: ProjectCreateContext;
    };

/**
 * action_view_project_ids (crm_lead.py:85-101). The domain's lead id is
 * self.id, the same value as the context's default_lead_id. A count of one
 * with no project id is impossible through the ORM and falls back to the list
 * action.
 */
export function computeProjectViewAction(input: ProjectViewActionInput): ProjectViewAction {
  const firstProjectId = input.projectIds[0];
  if (input.projectCount === 1 && firstProjectId !== undefined) {
    return { kind: 'tasks', projectId: firstProjectId, context: input.createContext };
  }
  return {
    kind: 'project-list',
    domain: [
      '|',
      ['lead_id', '=', input.createContext.default_lead_id],
      ['id', 'in', [...input.projectIds]],
    ],
    context: input.createContext,
  };
}

export interface OpportunityProjectContext {
  readonly is_sale_order: true;
  readonly default_project_id: bigint | null;
}

/**
 * _prepare_opportunity_quotation_context (crm_lead.py:103-110): the super
 * context (sale_crm's, ported as computeOpportunityQuotationContext in
 * @odoo/addon-sale-crm) plus `is_sale_order` and the last project as the
 * default. `project_ids[-1:].id` is the last id in recordset order, or False
 * when empty (null here). The port returns a new object instead of mutating.
 */
export function computeOpportunityQuotationProjectContext<
  T extends Readonly<Record<string, unknown>>,
>(baseContext: T, projectIds: readonly bigint[]): T & OpportunityProjectContext {
  return {
    ...baseContext,
    is_sale_order: true,
    default_project_id: projectIds[projectIds.length - 1] ?? null,
  };
}

// Pure port of Odoo 20 project_mrp mrp.production extensions.
// Source: odoo-old/addons/project_mrp/models/mrp_production.py (pinned
// 67611077d3ee)
//   _compute_project_id :11-15
//   action_generate_bom :17-20
//   action_open_project :22-29
// The project_id field (:9) is storage plus this compute and the shared
// project domain (project-domain.ts); its ORM wiring is not ported.

export interface ProjectIdComputeInput {
  /** production.bom_id.project_id; null when the BoM or its project is empty. */
  readonly bomProjectId: bigint | null;
  /** 'from_project_action' in env.context. */
  readonly fromProjectAction: boolean;
}

export interface ProjectIdComputeResult {
  /** False: the compute does nothing and keeps the current project. */
  readonly assign: boolean;
  /** The project to assign when assign is true; null when the BoM has none. */
  readonly projectId: bigint | null;
}

/**
 * _compute_project_id (mrp_production.py:11-15): the production project follows
 * its BoM's project, except in the context of the project's own manufacturing
 * orders action, where the project is already set and kept.
 */
export function computeProjectId(input: ProjectIdComputeInput): ProjectIdComputeResult {
  if (input.fromProjectAction) {
    return { assign: false, projectId: null };
  }
  return { assign: true, projectId: input.bomProjectId };
}

export interface BomGenerationAction extends Readonly<Record<string, unknown>> {
  readonly context?: Readonly<Record<string, unknown>>;
}

export interface BomGenerationActionValues extends Readonly<Record<string, unknown>> {
  readonly context: Readonly<Record<string, unknown>>;
}

/**
 * action_generate_bom (mrp_production.py:17-20): the mrp BoM generation action
 * with the production's project prefilled. Odoo mutates the super action's
 * context in place; the port returns a new action and leaves the input
 * untouched. The action lookup and the super method stay in the caller.
 * `self.project_id.id` is False on an empty many2one, so null becomes false. A
 * missing context is treated as empty.
 */
export function computeBomGenerationAction(
  action: BomGenerationAction,
  projectId: bigint | null,
): BomGenerationActionValues {
  return {
    ...action,
    context: { ...action.context, default_project_id: projectId ?? false },
  };
}

export interface OpenProjectActionValues {
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'project.project';
  readonly view_mode: 'form';
  /** self.project_id.id; False on an empty many2one. */
  readonly res_id: bigint | false;
}

/**
 * action_open_project (mrp_production.py:22-29): the form action of the
 * production's project. Odoo builds it without a name; res_id is False when no
 * project is set.
 */
export function buildOpenProjectAction(projectId: bigint | null): OpenProjectActionValues {
  return {
    type: 'ir.actions.act_window',
    res_model: 'project.project',
    view_mode: 'form',
    res_id: projectId ?? false,
  };
}

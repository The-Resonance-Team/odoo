// _compute_project_count (odoo-old/addons/crm_sale_project/models/crm_lead.py:11-22)
// and _compute_task_count (:24-35).
//
// The ORM aggregates (project.project._read_group and project.task._read_group)
// are the caller's: these functions group already-read rows and only decide the
// per-lead counts.

/** A project row with the fields both computes read. */
export interface LeadProject {
  readonly id: bigint;
  readonly leadId: bigint | null;
}

/** A task row: only its project matters for the lead task count. */
export interface LeadTask {
  readonly projectId: bigint;
}

/**
 * _compute_project_count (crm_lead.py:11-22): `project.project._read_group`
 * with domain `[('lead_id', 'in', self.ids)]`, grouped by `lead_id`, and each
 * lead reads its count with a 0 default (:21-22).
 */
export function computeProjectCounts(
  leadIds: readonly bigint[],
  projects: readonly LeadProject[],
): ReadonlyMap<bigint, number> {
  const wanted = new Set(leadIds);
  const counts = new Map<bigint, number>(leadIds.map((leadId) => [leadId, 0]));
  for (const project of projects) {
    if (project.leadId !== null && wanted.has(project.leadId)) {
      counts.set(project.leadId, (counts.get(project.leadId) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * _compute_task_count (crm_lead.py:24-35): `project.task._read_group` with
 * domain `[('project_id', 'in', self.project_ids.ids)]`, grouped by
 * `project_id.lead_id`, and each lead reads its count with a 0 default
 * (:34-35). A task of a project without a lead groups under the empty
 * crm.lead record, which never matches a real lead, so it counts nowhere.
 */
export function computeLeadTaskCounts(
  leadIds: readonly bigint[],
  projects: readonly LeadProject[],
  tasks: readonly LeadTask[],
): ReadonlyMap<bigint, number> {
  const wanted = new Set(leadIds);
  const leadOfProject = new Map<bigint, bigint>();
  for (const project of projects) {
    if (project.leadId !== null && wanted.has(project.leadId)) {
      leadOfProject.set(project.id, project.leadId);
    }
  }
  const counts = new Map<bigint, number>(leadIds.map((leadId) => [leadId, 0]));
  for (const task of tasks) {
    const leadId = leadOfProject.get(task.projectId);
    if (leadId !== undefined) {
      counts.set(leadId, (counts.get(leadId) ?? 0) + 1);
    }
  }
  return counts;
}

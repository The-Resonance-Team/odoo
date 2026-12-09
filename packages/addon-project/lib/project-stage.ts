// Pure parts of Odoo 20 project.project.stage behavior.
// Source: odoo-old/addons/project/models/project_project_stage.py
//   write          :40-57
//   action_unarchive :59-78
// and the stage selection in project_project.py
//   _default_stage_id :65-67, create :695-704, write :735-742.
// Searches and ORM writes stay in the caller: these functions decide from
// already-read rows.

export interface StageProjectRef {
  readonly id: bigint;
  readonly stageId: bigint;
}

/**
 * `write` (project_project_stage.py:55-57): archiving a stage archives its
 * projects (`search([('stage_id', 'in', self.ids)])`). Returns the project ids.
 */
export function selectProjectsByStage(
  projects: readonly StageProjectRef[],
  stageIds: readonly bigint[],
): bigint[] {
  const stages = new Set(stageIds);
  return projects.filter((project) => stages.has(project.stageId)).map((project) => project.id);
}

export interface StageCompanyChangeInput {
  readonly stageIds: readonly bigint[];
  readonly targetCompanyId: bigint;
  /** Projects linked to the stage, with their company. */
  readonly projects: readonly {
    readonly id: bigint;
    readonly stageId: bigint;
    readonly companyId: bigint | null;
  }[];
}

export interface StageCompanyChangeError {
  readonly projectId: bigint;
  readonly projectCompanyId: bigint;
}

/**
 * `write` (project_project_stage.py:40-54): changing a stage company is
 * refused when a project of that stage belongs to another company. The Odoo
 * search is `('company_id', '!=', company)`, and SQL `!=` never matches a
 * NULL company, so projects without company do not block the change. Returns
 * the first offending project, like `limit=1`.
 */
export function checkStageCompanyChange(
  input: StageCompanyChangeInput,
): StageCompanyChangeError | null {
  const stages = new Set(input.stageIds);
  const project = input.projects.find(
    (candidate) =>
      stages.has(candidate.stageId) &&
      candidate.companyId !== null &&
      candidate.companyId !== input.targetCompanyId,
  );
  return project && project.companyId !== null
    ? { projectId: project.id, projectCompanyId: project.companyId }
    : null;
}

export interface UnarchiveWizardInput {
  /** The stages that are active after the unarchive (`stage_active.ids`). */
  readonly activeStageIds: readonly bigint[];
  /** `project.project` searched with `active_test=False` and `active=False`. */
  readonly archivedProjects: readonly StageProjectRef[];
}

/**
 * `action_unarchive` (project_project_stage.py:59-78): after unarchiving
 * stages, a wizard is offered when an archived project still uses one of them.
 */
export function shouldOpenUnarchiveWizard(input: UnarchiveWizardInput): boolean {
  if (input.activeStageIds.length === 0) {
    return false;
  }
  const stages = new Set(input.activeStageIds);
  return input.archivedProjects.some((project) => stages.has(project.stageId));
}

export interface StageOrderValues {
  readonly id: bigint;
  readonly sequence: number | null;
  readonly companyId: bigint | null;
}

/**
 * Stage selection for a project company (project_project.py:695-704 and
 * :735-742): among stages in `_order = sequence, id`, keep those with no
 * company or the project company and take the first. Without a project
 * company only stages without company qualify. The input must already be in
 * `_order`.
 */
export function selectStageForCompany(
  stages: readonly StageOrderValues[],
  companyId: bigint | null,
): bigint | null {
  const stage = stages.find(
    (candidate) =>
      candidate.companyId === null || (companyId !== null && candidate.companyId === companyId),
  );
  return stage?.id ?? null;
}
